package app.drop.share

import android.content.Intent
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

class DropTileService : TileService() {
    override fun onStartListening() {
        super.onStartListening()
        qsTile?.state = if (ReceiveService.isEnabled(this)) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        qsTile?.updateTile()
    }

    override fun onClick() {
        super.onClick()
        val enabled = !ReceiveService.isEnabled(this)
        if (enabled) {
            if (!ReceiveService.hasWifi(this)) {
                val i = Intent(this, DropActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra("wifi_required", true)
                startActivityAndCollapse(i)
                return
            }
            if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                val i = Intent(this, DropActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra("enable_receiver", true)
                startActivityAndCollapse(i)
                return
            }
            startForegroundService(Intent(this, ReceiveService::class.java).setAction(ReceiveService.START))
        } else {
            stopService(Intent(this, ReceiveService::class.java))
        }
        qsTile?.state = if (enabled && ReceiveService.isEnabled(this)) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        qsTile?.updateTile()
    }
}

