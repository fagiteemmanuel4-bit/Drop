package app.drop.share

import android.app.*
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.os.IBinder
import java.net.ServerSocket
import java.net.Socket
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit
import java.util.concurrent.Executors

class ReceiveService : Service() {
    private var server: ServerSocket? = null
    private var nsd: NsdManager? = null
    private var registration: NsdManager.RegistrationListener? = null
    private val io = Executors.newCachedThreadPool()
    private val pending = ConcurrentHashMap<String, Socket>()
    private val decisions = ConcurrentHashMap<String, CompletableFuture<Boolean>>()

    override fun onCreate() {
        super.onCreate()
        if (!hasWifi(this)) { stopSelf(); return }
        val channel = "drop-receive"
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel(channel, "Drop receiving", NotificationManager.IMPORTANCE_LOW))
        val open = PendingIntent.getActivity(this, 0, Intent(this, DropActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        startForeground(41, Notification.Builder(this, channel).setSmallIcon(R.drawable.drop_icon).setContentTitle("Drop is on").setContentText("Available to receive on this Wi-Fi network").setContentIntent(open).setOngoing(true).build())
        setEnabled(this, true)
        io.execute { listen() }
    }

    private fun listen() {
        try {
            server = ServerSocket(0)
            val info = NsdServiceInfo().apply { serviceName = "Drop-${android.os.Build.MODEL.take(18)}"; serviceType = "_drop-share._tcp."; port = server!!.localPort }
            nsd = getSystemService(NSD_SERVICE) as NsdManager
            registration = object : NsdManager.RegistrationListener {
                override fun onServiceRegistered(i: NsdServiceInfo) {}
                override fun onRegistrationFailed(i: NsdServiceInfo, e: Int) {}
                override fun onServiceUnregistered(i: NsdServiceInfo) {}
                override fun onUnregistrationFailed(i: NsdServiceInfo, e: Int) {}
            }
            nsd?.registerService(info, NsdManager.PROTOCOL_DNS_SD, registration)
            while (!server!!.isClosed) {
                val socket = server!!.accept()
                io.execute { handle(socket) }
            }
        } catch (_: Exception) { stopSelf() }
    }

    private fun handle(socket: Socket) {
        try {
            socket.soTimeout = 120_000
            val input = DataInputStream(socket.getInputStream())
            val output = DataOutputStream(socket.getOutputStream())
            val count = input.readInt()
            if (count !in 1..30) throw IllegalArgumentException("Invalid item count")
            val names = (0 until count).map { input.readUTF().take(180) }
            val sizes = (0 until count).map { input.readLong().also { n -> if (n < 0 || n > 10L * 1024 * 1024 * 1024) throw IllegalArgumentException("Invalid size") } }
            val id = java.util.UUID.randomUUID().toString()
            pending[id] = socket
            val decision = CompletableFuture<Boolean>()
            decisions[id] = decision
            val i = Intent(this, DropActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("incoming_request", true).putExtra("request_id", id).putExtra("request_names", names.toTypedArray()).putExtra("request_sizes", sizes.toLongArray())
            val pi = PendingIntent.getActivity(this, id.hashCode(), i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            getSystemService(NotificationManager::class.java).notify(id.hashCode(), Notification.Builder(this, "drop-receive").setSmallIcon(R.drawable.drop_icon).setContentTitle("Drop transfer request").setContentText("${names.size} item${if (names.size == 1) "" else "s"} · tap to review").setContentIntent(pi).setAutoCancel(true).build())
            val accepted = decision.get(120, TimeUnit.SECONDS)
            decisions.remove(id)
            output.writeBoolean(accepted); output.flush()
            if (!accepted) { socket.close(); pending.remove(id); return }
            val folder = File(getExternalFilesDir(null), "Received").apply { mkdirs() }
            for (index in 0 until count) {
                val safe = File(names[index]).name.replace(Regex("[^A-Za-z0-9._ -]"), "_").ifBlank { "Drop-file" }
                val dest = File(folder, safe)
                FileOutputStream(dest).use { file ->
                    val buf = ByteArray(64 * 1024); var left = sizes[index]
                    while (left > 0) { val n = input.read(buf, 0, minOf(buf.size.toLong(), left).toInt()); if (n < 0) throw java.io.EOFException(); file.write(buf, 0, n); left -= n }
                }
            }
            output.writeBoolean(true); socket.close(); pending.remove(id)
        } catch (_: Exception) { try { socket.close() } catch (_: Exception) {}; val ids = pending.filterValues { it === socket }.keys; ids.forEach { pending.remove(it); decisions.remove(it)?.complete(false) } }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACCEPT || intent?.action == REJECT) {
            val id = intent.getStringExtra("request_id")
            if (id != null) decisions[id]?.complete(intent.action == ACCEPT)
        }
        return START_STICKY
    }
    override fun onBind(intent: Intent?): IBinder? = null
    override fun onDestroy() {
        setEnabled(this, false)
        try { server?.close() } catch (_: Exception) { }
        registration?.let { try { nsd?.unregisterService(it) } catch (_: Exception) { } }
        io.shutdownNow()
        pending.values.forEach { try { it.close() } catch (_: Exception) {} }
        decisions.values.forEach { it.complete(false) }
        super.onDestroy()
    }

    companion object {
        const val START = "app.drop.share.START"
        const val ACCEPT = "app.drop.share.ACCEPT"
        const val REJECT = "app.drop.share.REJECT"
        private const val PREFS = "drop-settings"
        fun isEnabled(c: Context) = c.getSharedPreferences(PREFS, 0).getBoolean("enabled", false)
        fun hasWifi(c: Context): Boolean {
            val cm = c.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val network = cm.activeNetwork ?: return false
            val caps = cm.getNetworkCapabilities(network) ?: return false
            return caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
        }
        private fun setEnabled(c: Context, value: Boolean) { c.getSharedPreferences(PREFS, 0).edit().putBoolean("enabled", value).apply() }
    }
}

