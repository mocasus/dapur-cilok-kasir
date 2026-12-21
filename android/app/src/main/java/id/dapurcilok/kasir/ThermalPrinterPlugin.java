package id.dapurcilok.kasir;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Base64;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.IOException;
import java.io.OutputStream;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "ThermalPrinter",
    permissions = {
        @Permission(
            alias = "bluetooth",
            strings = {
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_SCAN
            }
        )
    }
)
public class ThermalPrinterPlugin extends Plugin {

    private static final UUID SPP_UUID = UUID.fromString("00001101-0000-1000-8000-00805f9b34fb");
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private boolean hasBtPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            return true;
        }
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_CONNECT)
            == PackageManager.PERMISSION_GRANTED;
    }

    private boolean looksLikePrinter(String name, BluetoothDevice device) {
        if (name != null) {
            String low = name.toLowerCase();
            if (low.contains("print") || low.contains("pos") || low.contains("rpp")
                || low.contains("eppos") || low.contains("vsc") || low.contains("panda")
                || low.contains("iware") || low.contains("mtp") || low.contains("thermal")
                || low.contains("zj-") || low.contains("pt-") || low.contains("mpt")
                || low.contains("inner") || low.contains("epson") || low.contains("xprinter")) {
                return true;
            }
        }
        try {
            BluetoothClass btClass = device.getBluetoothClass();
            if (btClass != null && btClass.getMajorDeviceClass() == BluetoothClass.Device.Major.IMAGING) {
                return true;
            }
        } catch (SecurityException ignored) {
        }
        return false;
    }

    @PluginMethod
    public void listPairedPrinters(PluginCall call) {
        if (!hasBtPermission()) {
            requestPermissionForAlias("bluetooth", call, "btListPermissionCallback");
            return;
        }
        doListPaired(call);
    }

    @PermissionCallback
    private void btListPermissionCallback(PluginCall call) {
        if (hasBtPermission() || getPermissionState("bluetooth") == PermissionState.GRANTED) {
            doListPaired(call);
        } else {
            call.reject("Izin Bluetooth ditolak. Aktifkan izin Perangkat Sekitar di pengaturan aplikasi.");
        }
    }

    @SuppressLint("MissingPermission")
    private void doListPaired(PluginCall call) {
        BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
        if (adapter == null) {
            call.reject("Perangkat ini tidak memiliki Bluetooth.");
            return;
        }
        if (!adapter.isEnabled()) {
            call.reject("Bluetooth masih mati. Nyalakan Bluetooth tablet terlebih dahulu.");
            return;
        }

        Set<BluetoothDevice> bonded = adapter.getBondedDevices();
        List<JSObject> list = new ArrayList<>();
        if (bonded != null) {
            for (BluetoothDevice device : bonded) {
                String name = device.getName();
                JSObject obj = new JSObject();
                obj.put("name", name != null && !name.trim().isEmpty() ? name : device.getAddress());
                obj.put("address", device.getAddress());
                obj.put("isPrinterLikely", looksLikePrinter(name, device));
                list.add(obj);
            }
        }

        list.sort(Comparator
            .comparing((JSObject o) -> !o.optBoolean("isPrinterLikely", false))
            .thenComparing(o -> o.optString("name", "").toLowerCase()));

        JSArray arr = new JSArray();
        for (JSObject o : list) {
            arr.put(o);
        }
        JSObject ret = new JSObject();
        ret.put("printers", arr);
        call.resolve(ret);
    }

    @PluginMethod
    public void printRawBase64(PluginCall call) {
        if (!hasBtPermission()) {
            requestPermissionForAlias("bluetooth", call, "btPrintPermissionCallback");
            return;
        }
        doPrintRaw(call);
    }

    @PermissionCallback
    private void btPrintPermissionCallback(PluginCall call) {
        if (hasBtPermission() || getPermissionState("bluetooth") == PermissionState.GRANTED) {
            doPrintRaw(call);
        } else {
            call.reject("Izin Bluetooth ditolak. Aktifkan izin Perangkat Sekitar di pengaturan aplikasi.");
        }
    }

    @SuppressLint("MissingPermission")
    private void doPrintRaw(PluginCall call) {
        final String address = call.getString("address");
        final String b64 = call.getString("base64");
        if (address == null || address.trim().isEmpty()) {
            call.reject("Alamat MAC printer tidak valid.");
            return;
        }
        if (b64 == null || b64.isEmpty()) {
            call.reject("Data struk kosong.");
            return;
        }

        final byte[] data;
        try {
            data = Base64.decode(b64, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            call.reject("Data struk tidak valid.");
            return;
        }

        final BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
        if (adapter == null) {
            call.reject("Perangkat ini tidak memiliki Bluetooth.");
            return;
        }
        if (!adapter.isEnabled()) {
            call.reject("Bluetooth masih mati. Nyalakan Bluetooth tablet terlebih dahulu.");
            return;
        }

        executor.execute(() -> {
            BluetoothSocket socket = null;
            try {
                try {
                    adapter.cancelDiscovery();
                } catch (SecurityException ignored) {
                }

                BluetoothDevice device = adapter.getRemoteDevice(address.trim());
                try {
                    socket = device.createRfcommSocketToServiceRecord(SPP_UUID);
                    socket.connect();
                } catch (IOException primaryErr) {
                    closeQuietly(socket);
                    // Fallback channel 1 for stubborn cheap 58mm printers (e.g. RPP02N / MTP-II)
                    Method m = device.getClass().getMethod("createRfcommSocket", int.class);
                    socket = (BluetoothSocket) m.invoke(device, 1);
                    socket.connect();
                }

                OutputStream out = socket.getOutputStream();
                int chunkSize = 1024;
                for (int i = 0; i < data.length; i += chunkSize) {
                    int len = Math.min(chunkSize, data.length - i);
                    out.write(data, i, len);
                    out.flush();
                    if (i + chunkSize < data.length) {
                        Thread.sleep(25);
                    }
                }
                Thread.sleep(250);
                JSObject ret = new JSObject();
                ret.put("ok", true);
                call.resolve(ret);
            } catch (Exception e) {
                String msg = e.getMessage() != null ? e.getMessage() : "Koneksi printer gagal";
                call.reject("Gagal cetak ke printer: " + msg + ". Pastikan printer menyala & tidak tersambung ke HP lain.");
            } finally {
                closeQuietly(socket);
            }
        });
    }

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            ret.put("versionName", info.versionName != null ? info.versionName : "1.0.0");
            long code = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? info.getLongVersionCode()
                : info.versionCode;
            ret.put("versionCode", code);
            ret.put("packageName", getContext().getPackageName());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Gagal membaca versi aplikasi.");
        }
    }

    @PluginMethod
    public void vibrate(PluginCall call) {
        int ms = Math.max(10, Math.min(300, call.getInt("durationMs", 30)));
        try {
            Vibrator vibrator;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) getContext().getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                vibrator = vm != null ? vm.getDefaultVibrator() : null;
            } else {
                vibrator = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator != null && vibrator.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    vibrator.vibrate(ms);
                }
            }
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url");
        if (url == null || (!url.startsWith("https://") && !url.startsWith("http://"))) {
            call.reject("URL tidak valid.");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Tidak dapat membuka tautan di perangkat ini.");
        }
    }

    private void closeQuietly(BluetoothSocket socket) {
        if (socket != null) {
            try {
                socket.close();
            } catch (IOException ignored) {
            }
        }
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        executor.shutdownNow();
    }
}
