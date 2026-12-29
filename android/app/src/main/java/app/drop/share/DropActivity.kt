package app.drop.share

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Canvas
import android.graphics.RadialGradient
import android.graphics.Shader
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.Uri
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.Gravity
import android.view.View
import android.view.animation.DecelerateInterpolator
import android.widget.*
import java.util.concurrent.CopyOnWriteArrayList
import java.io.DataInputStream
import java.io.DataOutputStream
import java.net.Socket
import android.provider.OpenableColumns

class DropActivity : Activity() {
    private val notificationRequestCode = 410
    private lateinit var root: LinearLayout
    private var nsd: NsdManager? = null
    private var discovery: NsdManager.DiscoveryListener? = null
    private val peers = CopyOnWriteArrayList<NsdServiceInfo>()
    private val chosen = CopyOnWriteArrayList<Uri>()
    private val textColor = Color.rgb(239, 242, 250)
    private val muted = Color.rgb(158, 166, 184)
    private val accent = Color.rgb(93, 190, 255)
    private var requestId: String? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(9, 12, 21); window.navigationBarColor = Color.rgb(9, 12, 21)
        root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; setPadding(24, 34, 24, 24); setBackgroundColor(Color.rgb(9, 12, 21)) }
        setContentView(root)
        chosen.clear()
        if (intent.action == Intent.ACTION_SEND) (intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM))?.let { chosen.add(it) }
        if (intent.action == Intent.ACTION_SEND_MULTIPLE) intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM)?.let { chosen.addAll(it) }
        if (intent.getBooleanExtra("enable_receiver", false)) {
            if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), notificationRequestCode)
            } else enableReceiver()
        }
        if (intent.getBooleanExtra("incoming_request", false)) showIncoming(intent) else showHome()
    }

    private fun enableReceiver() {
        if (!ReceiveService.hasWifi(this)) {
            intent.putExtra("wifi_required", true)
            showHome()
            return
        }
        if (android.os.Build.VERSION.SDK_INT >= 26) startForegroundService(Intent(this, ReceiveService::class.java).setAction(ReceiveService.START))
        else startService(Intent(this, ReceiveService::class.java).setAction(ReceiveService.START))
        showHome()
    }

    @Deprecated("Android permission callback")
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == notificationRequestCode) {
            if (grantResults.firstOrNull() == android.content.pm.PackageManager.PERMISSION_GRANTED) enableReceiver()
            else {
                intent.putExtra("permission_denied", true)
                showHome()
            }
        }
    }

    private fun title(t: String, size: Float = 28f) = TextView(this).apply { text = t; textSize = size; setTextColor(textColor); gravity = Gravity.CENTER; setPadding(0, 8, 0, 8) }
    private fun button(t: String, action: () -> Unit) = Button(this).apply { text = t; setOnClickListener { action() }; isAllCaps = false }
    private fun showHome() {
        root.removeAllViews()
        root.addView(DropView(this), LinearLayout.LayoutParams(150, 170))
        root.addView(title(if (chosen.isEmpty()) "Drop" else "Share with Drop"))
        root.addView(title(if (ReceiveService.isEnabled(this)) "Receiving is on" else "Turn on Drop from Quick Settings" , 15f).apply { setTextColor(muted) })
        if (intent.getBooleanExtra("wifi_required", false)) root.addView(title("Turn on Wi-Fi or connect to a hotspot to enable Drop.", 15f).apply { setTextColor(Color.rgb(255, 177, 119)) })
        if (intent.getBooleanExtra("permission_denied", false)) root.addView(title("Allow notifications to see and answer receive requests.", 15f).apply { setTextColor(Color.rgb(255, 177, 119)) })
        if (chosen.isNotEmpty()) {
            root.addView(title("${chosen.size} item${if (chosen.size == 1) "" else "s"} ready", 16f))
            root.addView(button("Find nearby devices") { discover() })
        } else {
            root.addView(title("Add Drop to Quick Settings for a fast on/off switch.", 15f).apply { setTextColor(muted) })
            root.addView(button("Open Quick Settings instructions") { startActivity(Intent(android.provider.Settings.ACTION_SETTINGS)) })
            root.addView(button("Find nearby Drop devices") { discover() })
        }
        root.addView(button("Done") { finish() })
    }

    private fun showIncoming(i: Intent) {
        requestId = i.getStringExtra("request_id")
        val names = i.getStringArrayExtra("request_names") ?: emptyArray()
        val sizes = i.getLongArrayExtra("request_sizes") ?: longArrayOf()
        root.removeAllViews(); root.addView(DropView(this), LinearLayout.LayoutParams(150, 170))
        root.addView(title("Receive from nearby device?", 23f))
        root.addView(title(names.joinToString("\n") { name -> "$name · ${formatSize(sizes.getOrElse(names.indexOf(name)) { 0 })}" }, 15f).apply { setTextColor(muted) })
        root.addView(button("Accept and receive") { respond(true) })
        root.addView(button("Decline") { respond(false) })
    }

    private fun respond(accept: Boolean) {
        requestId?.let { id -> startService(Intent(this, ReceiveService::class.java).setAction(if (accept) ReceiveService.ACCEPT else ReceiveService.REJECT).putExtra("request_id", id)) }
        if (accept) animateTransfer() else finish()
    }

    private fun formatSize(n: Long): String = when { n >= 1_000_000_000 -> "%.1f GB".format(n / 1_000_000_000.0); n >= 1_000_000 -> "%.1f MB".format(n / 1_000_000.0); n >= 1_000 -> "%.0f KB".format(n / 1_000.0); else -> "$n B" }

    private fun discover() {
        root.removeAllViews(); root.addView(DropView(this), LinearLayout.LayoutParams(110, 125)); root.addView(title("Looking for nearby devices…", 22f))
        root.addView(title("Devices must have Drop on and use the same Wi-Fi.", 14f).apply { setTextColor(muted) })
        val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        root.addView(list, LinearLayout.LayoutParams(-1, 0, 1f))
        root.addView(button("Cancel") { stopDiscovery(); showHome() })
        nsd = getSystemService(NSD_SERVICE) as NsdManager
        discovery = object : NsdManager.DiscoveryListener {
            override fun onDiscoveryStarted(type: String) {}
            override fun onStartDiscoveryFailed(type: String, code: Int) { runOnUiThread { list.addView(title("Could not scan. Check Wi-Fi and try again.", 16f)) } }
            override fun onStopDiscoveryFailed(type: String, code: Int) {}
            override fun onDiscoveryStopped(type: String) {}
            override fun onServiceLost(info: NsdServiceInfo) { peers.removeAll { it.serviceName == info.serviceName }; runOnUiThread { renderPeers(list) } }
            override fun onServiceFound(info: NsdServiceInfo) {
                if (info.serviceType.contains("_drop-share._tcp")) nsd?.resolveService(info, object : NsdManager.ResolveListener {
                    override fun onResolveFailed(i: NsdServiceInfo, code: Int) {}
                    override fun onServiceResolved(i: NsdServiceInfo) { if (i.serviceName != "Drop-${android.os.Build.MODEL.take(18)}") { peers.add(i); runOnUiThread { renderPeers(list) } } }
                })
            }
        }
        try { nsd?.discoverServices("_drop-share._tcp.", NsdManager.PROTOCOL_DNS_SD, discovery) } catch (_: Exception) { list.addView(title("Wi-Fi discovery is unavailable.", 16f)) }
    }

    private fun renderPeers(list: LinearLayout) {
        list.removeAllViews()
        if (peers.isEmpty()) { list.addView(title("Waiting for devices…", 16f).apply { setTextColor(muted) }); return }
        peers.distinctBy { it.serviceName }.forEach { peer -> list.addView(button("◉   ${peer.serviceName}") { consent(peer) }) }
    }

    private fun consent(peer: NsdServiceInfo) {
        root.removeAllViews(); root.addView(DropView(this), LinearLayout.LayoutParams(140, 160)); root.addView(title("Send to ${peer.serviceName}?", 23f))
        root.addView(title("${chosen.size} item${if (chosen.size == 1) "" else "s"} · the other device must accept before receiving.", 15f).apply { setTextColor(muted) })
        root.addView(button("Send") { sendTo(peer) }); root.addView(button("Cancel") { showHome() })
    }

    private fun sendTo(peer: NsdServiceInfo) {
        root.removeAllViews(); root.addView(DropView(this), LinearLayout.LayoutParams(180, 200)); root.addView(title("Connecting to ${peer.serviceName}…", 20f))
        Thread {
            try {
                val socket = Socket(peer.host, peer.port).apply { soTimeout = 120_000 }
                val out = DataOutputStream(socket.getOutputStream()); val input = DataInputStream(socket.getInputStream())
                val items = chosen.map { uri ->
                    val name = contentResolver.query(uri, null, null, null, null)?.use { c -> val col = c.getColumnIndex(OpenableColumns.DISPLAY_NAME); if (c.moveToFirst() && col >= 0) c.getString(col) else "Drop-file" } ?: "Drop-file"
                    val size = contentResolver.query(uri, null, null, null, null)?.use { c -> val col = c.getColumnIndex(OpenableColumns.SIZE); if (c.moveToFirst() && col >= 0) c.getLong(col) else -1L } ?: -1L
                    Triple(uri, name, size)
                }
                out.writeInt(items.size); items.forEach { out.writeUTF(it.second.take(180)) }; items.forEach { out.writeLong(it.third) }; out.flush()
                val accepted = input.readBoolean()
                if (!accepted) throw IllegalStateException("The other device declined the request")
                runOnUiThread { root.removeAllViews(); val d = DropView(this); root.addView(d, LinearLayout.LayoutParams(210, 230)); root.addView(title("Sending…", 23f)); root.addView(button("Close") { finish() }); pulse(d) }
                items.forEach { (uri, _, expected) -> contentResolver.openInputStream(uri).use { stream ->
                    if (stream == null) throw IllegalStateException("Could not open a shared file")
                    val buffer = ByteArray(64 * 1024); var sent = 0L
                    while (true) { val n = stream.read(buffer); if (n < 0) break; out.write(buffer, 0, n); sent += n }
                    if (expected >= 0 && sent != expected) throw IllegalStateException("A file changed while sending")
                } }
                out.flush(); val done = input.readBoolean(); socket.close()
                runOnUiThread { root.removeAllViews(); root.addView(DropView(this), LinearLayout.LayoutParams(180, 200)); root.addView(title(if (done) "Sent successfully" else "Transfer incomplete", 23f)); root.addView(button("Done") { finish() }) }
            } catch (e: Exception) { runOnUiThread { root.removeAllViews(); root.addView(title("Could not send", 24f)); root.addView(title(e.message ?: "Check Wi-Fi and try again.", 15f).apply { setTextColor(muted) }); root.addView(button("Back") { showHome() }) } }
        }.start()
    }

    private fun pulse(view: View) { view.animate().scaleX(1.08f).scaleY(1.08f).setDuration(850).setInterpolator(DecelerateInterpolator()).withEndAction { if (!isFinishing) view.animate().scaleX(1f).scaleY(1f).setDuration(850).withEndAction { if (!isFinishing) pulse(view) }.start() }.start(); (getSystemService(VIBRATOR_SERVICE) as? Vibrator)?.let { if (it.hasVibrator()) it.vibrate(VibrationEffect.createOneShot(30, VibrationEffect.DEFAULT_AMPLITUDE)) } }

    private fun animateTransfer() {
        root.removeAllViews(); val drop = DropView(this); root.addView(drop, LinearLayout.LayoutParams(210, 230)); root.addView(title("Sending…", 23f)); root.addView(title("Keep Drop open while the transfer is active.", 14f).apply { setTextColor(muted) })
        (getSystemService(VIBRATOR_SERVICE) as? Vibrator)?.let { if (it.hasVibrator()) it.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 35, 70, 35), -1)) }
        drop.animate().scaleX(1.08f).scaleY(1.08f).setDuration(850).setInterpolator(DecelerateInterpolator()).withEndAction { drop.animate().scaleX(1f).scaleY(1f).setDuration(850).start() }.start()
        root.addView(button("Done") { showHome() })
    }

    private fun stopDiscovery() { try { discovery?.let { nsd?.stopServiceDiscovery(it) } } catch (_: Exception) {}; peers.clear() }
    override fun onDestroy() { stopDiscovery(); super.onDestroy() }

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); setIntent(intent); if (intent.getBooleanExtra("incoming_request", false)) showIncoming(intent) }

    private class DropView(context: android.content.Context) : View(context) {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val w = width.toFloat(); val h = height.toFloat()
            paint.shader = RadialGradient(w * .5f, h * .55f, w * .48f, intArrayOf(Color.rgb(114, 226, 255), Color.rgb(89, 133, 255), Color.rgb(181, 88, 255)), null, Shader.TileMode.CLAMP)
            val path = android.graphics.Path().apply { moveTo(w*.5f,h*.08f); cubicTo(w*.65f,h*.28f,w*.84f,h*.46f,w*.82f,h*.62f); cubicTo(w*.8f,h*.84f,w*.66f,h*.94f,w*.5f,h*.94f); cubicTo(w*.31f,h*.94f,w*.16f,h*.8f,w*.18f,h*.62f); cubicTo(w*.19f,h*.46f,w*.37f,h*.27f,w*.5f,h*.08f); close() }
            canvas.drawPath(path, paint); paint.shader = null
            paint.color = Color.argb(100,255,255,255); paint.style = Paint.Style.STROKE; paint.strokeWidth = 2f
            canvas.drawArc(w*.31f,h*.48f,w*.7f,h*.78f,10f,150f,false,paint); paint.style = Paint.Style.FILL
        }
    }
}

