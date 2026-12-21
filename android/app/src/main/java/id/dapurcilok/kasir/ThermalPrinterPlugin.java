package id.dapurcilok.kasir;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.ParcelUuid;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Base64;
import android.util.Log;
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
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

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

    private static final String TAG = "ThermalPrinter";
    private static final String PREFS_NAME = "kasir_thermal_printer_prefs";
    private static final String PREF_STRATEGY_PREFIX = "strategy_";
    private static final UUID SPP_UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");

    private static final long CONNECT_TIMEOUT_MS = 6500L;
    private static final long DISCOVERY_SETTLE_MS = 300L;
    private static final long RETRY_SETTLE_MS = 450L;
    private static final int WRITE_CHUNK_SIZE = 256;
    private static final long WRITE_CHUNK_DELAY_MS = 20L;
    private static final long POST_WRITE_FLUSH_WAIT_MS = 180L;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final ScheduledExecutorService timeoutScheduler = Executors.newSingleThreadScheduledExecutor();
    private final Object connectionLock = new Object();

    private BluetoothSocket activeSocket = null;
    private OutputStream activeOut = null;
    private String activeAddress = null;
    private String activeName = null;
    private String activeMethod = null;
    private volatile String connectionState = "disconnected"; // disconnected | connecting | connected | error
    private volatile String lastErrorCode = "";
    private volatile String lastErrorMessage = "";
    private final List<String> recentLogs = new ArrayList<>();
    private BroadcastReceiver btReceiver = null;

    @Override
    public void load() {
        super.load();
        registerBtStateReceiver();
    }

    private void registerBtStateReceiver() {
        if (btReceiver != null || getContext() == null) return;
        btReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null || intent.getAction() == null) return;
                String action = intent.getAction();
                if (BluetoothAdapter.ACTION_STATE_CHANGED.equals(action)) {
                    int state = intent.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR);
                    if (state == BluetoothAdapter.STATE_OFF || state == BluetoothAdapter.STATE_TURNING_OFF) {
                        appendLog("Bluetooth adapter dimatikan, menutup socket aktif.");
                        closeActiveConnection("BT_DISABLED", "Bluetooth dimatikan.");
                    }
                } else if (BluetoothDevice.ACTION_ACL_DISCONNECTED.equals(action)) {
                    BluetoothDevice dev = getParcelableDevice(intent);
                    String addr = dev != null ? dev.getAddress() : null;
                    synchronized (connectionLock) {
                        if (activeAddress != null && activeAddress.equalsIgnoreCase(addr)) {
                            appendLog("ACL disconnected dari printer " + addr);
                            closeActiveConnectionLocked("SOCKET_DISCONNECTED", "Koneksi printer terputus.");
                        }
                    }
                }
            }
        };
        try {
            IntentFilter filter = new IntentFilter();
            filter.addAction(BluetoothAdapter.ACTION_STATE_CHANGED);
            filter.addAction(BluetoothDevice.ACTION_ACL_DISCONNECTED);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                getContext().registerReceiver(btReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
            } else {
                getContext().registerReceiver(btReceiver, filter);
            }
        } catch (Exception e) {
            Log.w(TAG, "Gagal mendaftarkan BroadcastReceiver BT: " + e.getMessage());
        }
    }

    @SuppressWarnings("deprecation")
    private BluetoothDevice getParcelableDevice(Intent intent) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE, BluetoothDevice.class);
        }
        return intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
    }

    private void appendLog(String message) {
        Log.d(TAG, message);
        synchronized (recentLogs) {
            String stamped = android.text.format.DateFormat.format("HH:mm:ss", System.currentTimeMillis()) + " " + message;
            recentLogs.add(stamped);
            if (recentLogs.size() > 25) {
                recentLogs.remove(0);
            }
        }
    }

    private void clearLogs() {
        synchronized (recentLogs) {
            recentLogs.clear();
        }
    }

    private JSArray getLogsSnapshot() {
        JSArray arr = new JSArray();
        synchronized (recentLogs) {
            for (String line : recentLogs) {
                arr.put(line);
            }
        }
        return arr;
    }

    private JSObject buildStatusObject() {
        JSObject ret = new JSObject();
        synchronized (connectionLock) {
            boolean actuallyConnected = activeSocket != null && activeSocket.isConnected() && activeOut != null;
            if (!actuallyConnected && "connected".equals(connectionState)) {
                connectionState = "disconnected";
            }
            ret.put("state", connectionState);
            ret.put("connected", actuallyConnected);
            ret.put("address", activeAddress != null ? activeAddress : "");
            ret.put("name", activeName != null ? activeName : "");
            ret.put("method", activeMethod != null ? activeMethod : "");
            ret.put("errorCode", lastErrorCode);
            ret.put("errorMessage", lastErrorMessage);
        }
        ret.put("logs", getLogsSnapshot());
        return ret;
    }

    private void emitStatusChange() {
        notifyListeners("connectionStateChanged", buildStatusObject());
    }

    private boolean hasConnectPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            return true;
        }
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_CONNECT)
            == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasScanPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            return true;
        }
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_SCAN)
            == PackageManager.PERMISSION_GRANTED;
    }

    private String deviceTypeLabel(int type) {
        if (type == BluetoothDevice.DEVICE_TYPE_CLASSIC) return "CLASSIC";
        if (type == BluetoothDevice.DEVICE_TYPE_DUAL) return "DUAL";
        if (type == BluetoothDevice.DEVICE_TYPE_LE) return "LE";
        return "UNKNOWN";
    }

    private String bondStateLabel(int state) {
        if (state == BluetoothDevice.BOND_BONDED) return "BONDED";
        if (state == BluetoothDevice.BOND_BONDING) return "BONDING";
        return "NONE";
    }

    private boolean looksLikePrinter(String name, BluetoothDevice device) {
        try {
            BluetoothClass btClass = device.getBluetoothClass();
            if (btClass != null) {
                int major = btClass.getMajorDeviceClass();
                if (major == BluetoothClass.Device.Major.IMAGING) {
                    return true;
                }
                // Explicitly exclude headphones, speakers, phones, laptops, wearables, health & toys
                if (major == BluetoothClass.Device.Major.AUDIO_VIDEO
                    || major == BluetoothClass.Device.Major.PHONE
                    || major == BluetoothClass.Device.Major.COMPUTER
                    || major == BluetoothClass.Device.Major.WEARABLE
                    || major == BluetoothClass.Device.Major.HEALTH
                    || major == BluetoothClass.Device.Major.TOY) {
                    return false;
                }
            }
        } catch (SecurityException ignored) {
        }
        if (name != null) {
            String low = name.toLowerCase();
            if (low.contains("print") || low.contains("pos") || low.contains("rpp")
                || low.contains("rp58") || low.contains("rp80") || low.contains("eppos")
                || low.contains("vsc") || low.contains("panda") || low.contains("iware")
                || low.contains("mtp") || low.contains("mpt") || low.contains("thermal")
                || low.contains("zj-") || low.contains("zj58") || low.contains("zj80")
                || low.contains("pt-") || low.contains("bt-58") || low.contains("bt58")
                || low.contains("58mm") || low.contains("80mm") || low.contains("m58")
                || low.contains("m80") || low.contains("tm-t") || low.contains("tm-p")
                || low.contains("inner") || low.contains("epson") || low.contains("xprinter")
                || low.contains("gprinter") || low.contains("rongta") || low.contains("hoin")
                || low.contains("bixolon") || low.contains("sunmi") || low.contains("goojprt")
                || low.contains("peripage") || low.contains("phomemo") || low.contains("walkprint")
                || low.contains("funprint") || low.contains("munbyn") || low.contains("qsprinter")
                || low.contains("ab-320") || low.contains("star ")) {
                return true;
            }
        }
        return false;
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    private String getPreferredStrategy(String mac) {
        if (mac == null) return null;
        return prefs().getString(PREF_STRATEGY_PREFIX + mac.trim().toUpperCase(), null);
    }

    private void savePreferredStrategy(String mac, String strategyId) {
        if (mac == null || strategyId == null) return;
        prefs().edit().putString(PREF_STRATEGY_PREFIX + mac.trim().toUpperCase(), strategyId).apply();
    }

    private void clearPreferredStrategy(String mac) {
        if (mac == null) return;
        prefs().edit().remove(PREF_STRATEGY_PREFIX + mac.trim().toUpperCase()).apply();
    }

    private void closeActiveConnection(String errCode, String errMsg) {
        synchronized (connectionLock) {
            closeActiveConnectionLocked(errCode, errMsg);
        }
        emitStatusChange();
    }

    private void closeActiveConnectionLocked(String errCode, String errMsg) {
        if (activeOut != null) {
            try {
                activeOut.close();
            } catch (IOException ignored) {
            }
            activeOut = null;
        }
        if (activeSocket != null) {
            try {
                activeSocket.close();
            } catch (IOException ignored) {
            }
            activeSocket = null;
        }
        activeMethod = null;
        connectionState = errCode == null || errCode.isEmpty() ? "disconnected" : "error";
        lastErrorCode = errCode != null ? errCode : "";
        lastErrorMessage = errMsg != null ? errMsg : "";
    }

    private void rejectWithDetail(PluginCall call, String code, String message) {
        JSObject data = new JSObject();
        data.put("code", code);
        data.put("logs", getLogsSnapshot());
        call.reject(message, code, data);
    }

    @PluginMethod
    public void getConnectionStatus(PluginCall call) {
        call.resolve(buildStatusObject());
    }

    @PluginMethod
    public void listPairedPrinters(PluginCall call) {
        if (!hasConnectPermission()) {
            requestPermissionForAlias("bluetooth", call, "btListPermissionCallback");
            return;
        }
        doListPaired(call);
    }

    @PermissionCallback
    private void btListPermissionCallback(PluginCall call) {
        if (hasConnectPermission() || getPermissionState("bluetooth") == PermissionState.GRANTED) {
            doListPaired(call);
        } else {
            rejectWithDetail(call, "PERMISSION_DENIED", "Izin Bluetooth ditolak. Aktifkan izin Perangkat Sekitar di pengaturan aplikasi.");
        }
    }

    @SuppressLint("MissingPermission")
    private void doListPaired(PluginCall call) {
        BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
        if (adapter == null) {
            rejectWithDetail(call, "BT_UNAVAILABLE", "Perangkat ini tidak memiliki adapter Bluetooth.");
            return;
        }
        if (!adapter.isEnabled()) {
            rejectWithDetail(call, "BT_DISABLED", "Bluetooth perangkat masih mati. Nyalakan Bluetooth terlebih dahulu.");
            return;
        }

        Set<BluetoothDevice> bonded;
        try {
            bonded = adapter.getBondedDevices();
        } catch (SecurityException e) {
            rejectWithDetail(call, "PERMISSION_DENIED", "Izin Bluetooth diperlukan untuk membaca perangkat ter-pair.");
            return;
        }

        List<JSObject> list = new ArrayList<>();
        String currentAddr;
        boolean currentConnected;
        synchronized (connectionLock) {
            currentAddr = activeAddress;
            currentConnected = activeSocket != null && activeSocket.isConnected() && activeOut != null;
        }

        if (bonded != null) {
            for (BluetoothDevice device : bonded) {
                String name = null;
                int type = BluetoothDevice.DEVICE_TYPE_UNKNOWN;
                int bondState = BluetoothDevice.BOND_NONE;
                try {
                    name = device.getName();
                    type = device.getType();
                    bondState = device.getBondState();
                } catch (SecurityException ignored) {
                }
                String address = device.getAddress();
                boolean isConnected = currentConnected && address != null && address.equalsIgnoreCase(currentAddr);
                JSObject obj = new JSObject();
                obj.put("name", name != null && !name.trim().isEmpty() ? name : address);
                obj.put("address", address);
                obj.put("isPrinterLikely", looksLikePrinter(name, device));
                obj.put("type", deviceTypeLabel(type));
                obj.put("bondState", bondStateLabel(bondState));
                obj.put("connected", isConnected);
                obj.put("preferredMethod", getPreferredStrategy(address) != null ? getPreferredStrategy(address) : "");
                list.add(obj);
            }
        }

        list.sort(Comparator
            .comparing((JSObject o) -> !o.optBoolean("connected", false))
            .thenComparing(o -> !o.optBoolean("isPrinterLikely", false))
            .thenComparing(o -> o.optString("name", "").toLowerCase()));

        JSArray arr = new JSArray();
        for (JSObject o : list) {
            arr.put(o);
        }
        JSObject ret = new JSObject();
        ret.put("printers", arr);
        ret.put("status", buildStatusObject());
        call.resolve(ret);
    }

    @PluginMethod
    public void connectPrinter(PluginCall call) {
        if (!hasConnectPermission()) {
            requestPermissionForAlias("bluetooth", call, "btConnectPermissionCallback");
            return;
        }
        doConnectPrinter(call);
    }

    @PermissionCallback
    private void btConnectPermissionCallback(PluginCall call) {
        if (hasConnectPermission() || getPermissionState("bluetooth") == PermissionState.GRANTED) {
            doConnectPrinter(call);
        } else {
            rejectWithDetail(call, "PERMISSION_DENIED", "Izin Bluetooth ditolak. Aktifkan izin Perangkat Sekitar di pengaturan aplikasi.");
        }
    }

    private void doConnectPrinter(PluginCall call) {
        final String address = call.getString("address");
        if (address == null || address.trim().isEmpty()) {
            rejectWithDetail(call, "INVALID_ADDRESS", "Alamat MAC printer tidak valid.");
            return;
        }

        executor.execute(() -> {
            try {
                ConnectResult result = ensureConnected(address.trim(), true);
                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("address", result.address);
                ret.put("name", result.name);
                ret.put("method", result.method);
                ret.put("status", buildStatusObject());
                call.resolve(ret);
            } catch (PrinterException e) {
                rejectWithDetail(call, e.code, e.getMessage());
            }
        });
    }

    @PluginMethod
    public void disconnectPrinter(PluginCall call) {
        executor.execute(() -> {
            appendLog("Memutus koneksi printer secara manual.");
            closeActiveConnection("", "");
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("status", buildStatusObject());
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void printRawBase64(PluginCall call) {
        if (!hasConnectPermission()) {
            requestPermissionForAlias("bluetooth", call, "btPrintPermissionCallback");
            return;
        }
        doPrintRaw(call);
    }

    @PermissionCallback
    private void btPrintPermissionCallback(PluginCall call) {
        if (hasConnectPermission() || getPermissionState("bluetooth") == PermissionState.GRANTED) {
            doPrintRaw(call);
        } else {
            rejectWithDetail(call, "PERMISSION_DENIED", "Izin Bluetooth ditolak. Aktifkan izin Perangkat Sekitar di pengaturan aplikasi.");
        }
    }

    private void doPrintRaw(PluginCall call) {
        final String address = call.getString("address");
        final String b64 = call.getString("base64");
        if (address == null || address.trim().isEmpty()) {
            rejectWithDetail(call, "INVALID_ADDRESS", "Alamat MAC printer tidak valid.");
            return;
        }
        if (b64 == null || b64.isEmpty()) {
            rejectWithDetail(call, "EMPTY_PAYLOAD", "Data struk kosong.");
            return;
        }

        final byte[] data;
        try {
            data = Base64.decode(b64, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            rejectWithDetail(call, "INVALID_PAYLOAD", "Format data struk base64 tidak valid.");
            return;
        }

        executor.execute(() -> {
            String target = address.trim();
            try {
                ConnectResult conn = ensureConnected(target, false);
                try {
                    writeBytesSafely(data);
                } catch (IOException writeErr) {
                    appendLog("Write gagal pada socket lama (" + writeErr.getMessage() + "), mencoba reconnect sekali...");
                    closeActiveConnection("SOCKET_CLOSED", "Koneksi terputus saat kirim data.");
                    sleepQuietly(RETRY_SETTLE_MS);
                    conn = ensureConnected(target, true);
                    try {
                        writeBytesSafely(data);
                    } catch (IOException retryErr) {
                        closeActiveConnection("WRITE_FAILED", "Gagal mengirim data ke printer setelah reconnect.");
                        throw new PrinterException(
                            "WRITE_FAILED",
                            "Koneksi sempat tersambung (" + conn.method + "), tetapi gagal mengirim data ESC/POS: " + safeMsg(retryErr)
                        );
                    }
                }

                appendLog("Cetak sukses (" + data.length + " byte) via " + conn.method + " ke " + conn.name);
                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("name", conn.name);
                ret.put("address", conn.address);
                ret.put("method", conn.method);
                ret.put("bytesSent", data.length);
                ret.put("status", buildStatusObject());
                call.resolve(ret);
            } catch (PrinterException e) {
                rejectWithDetail(call, e.code, e.getMessage());
            }
        });
    }

    private void writeBytesSafely(byte[] data) throws IOException {
        OutputStream out;
        BluetoothSocket socket;
        synchronized (connectionLock) {
            out = activeOut;
            socket = activeSocket;
        }
        if (socket == null || !socket.isConnected() || out == null) {
            throw new IOException("Socket tidak aktif.");
        }

        int total = data.length;
        appendLog("Mengirim payload ESC/POS " + total + " byte (chunk " + WRITE_CHUNK_SIZE + " byte)...");
        for (int i = 0; i < total; i += WRITE_CHUNK_SIZE) {
            int len = Math.min(WRITE_CHUNK_SIZE, total - i);
            out.write(data, i, len);
            out.flush();
            if (i + WRITE_CHUNK_SIZE < total) {
                sleepQuietly(WRITE_CHUNK_DELAY_MS);
            }
        }
        sleepQuietly(POST_WRITE_FLUSH_WAIT_MS);
    }

    @SuppressLint("MissingPermission")
    private ConnectResult ensureConnected(String rawAddress, boolean forceReconnect) throws PrinterException {
        BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
        if (adapter == null) {
            throw new PrinterException("BT_UNAVAILABLE", "Perangkat ini tidak memiliki adapter Bluetooth.");
        }
        if (!adapter.isEnabled()) {
            closeActiveConnection("BT_DISABLED", "Bluetooth perangkat mati.");
            throw new PrinterException("BT_DISABLED", "Bluetooth perangkat masih mati. Nyalakan Bluetooth terlebih dahulu.");
        }

        String mac = rawAddress.trim().toUpperCase();
        boolean closedOld = false;
        synchronized (connectionLock) {
            if (!forceReconnect
                && activeSocket != null
                && activeSocket.isConnected()
                && activeOut != null
                && mac.equalsIgnoreCase(activeAddress)) {
                appendLog("Menggunakan kembali socket aktif ke " + activeName + " (" + activeMethod + ").");
                return new ConnectResult(activeAddress, activeName, activeMethod);
            }
            if (activeSocket != null) {
                appendLog("Menutup socket lama sebelum membuat koneksi baru...");
                closeActiveConnectionLocked("", "");
                closedOld = true;
            }
            connectionState = "connecting";
            lastErrorCode = "";
            lastErrorMessage = "";
            activeAddress = mac;
        }
        if (closedOld) {
            sleepQuietly(RETRY_SETTLE_MS);
        }
        emitStatusChange();
        clearLogs();

        final BluetoothDevice device;
        try {
            device = adapter.getRemoteDevice(mac);
        } catch (IllegalArgumentException e) {
            closeActiveConnection("INVALID_ADDRESS", "Alamat MAC printer tidak valid: " + mac);
            throw new PrinterException("INVALID_ADDRESS", "Alamat MAC printer tidak valid: " + mac);
        }

        String devName = mac;
        int devType = BluetoothDevice.DEVICE_TYPE_UNKNOWN;
        int bondState = BluetoothDevice.BOND_NONE;
        ParcelUuid[] sdpUuids = null;
        try {
            if (device.getName() != null && !device.getName().trim().isEmpty()) {
                devName = device.getName().trim();
            }
            devType = device.getType();
            bondState = device.getBondState();
            sdpUuids = device.getUuids();
        } catch (SecurityException e) {
            closeActiveConnection("PERMISSION_DENIED", "Izin Bluetooth CONNECT ditolak.");
            throw new PrinterException("PERMISSION_DENIED", "Izin Bluetooth ditolak. Aktifkan izin Perangkat Sekitar di pengaturan aplikasi.");
        }

        appendLog("Target: " + devName + " [" + mac + "] type=" + deviceTypeLabel(devType) + " bond=" + bondStateLabel(bondState));

        if (bondState == BluetoothDevice.BOND_NONE) {
            String msg = "Printer " + devName + " belum ter-pair (BOND_NONE). Pair ulang di Pengaturan Bluetooth.";
            appendLog(msg);
            closeActiveConnection("DEVICE_NOT_PAIRED", msg);
            throw new PrinterException("DEVICE_NOT_PAIRED", msg);
        }

        if (devType == BluetoothDevice.DEVICE_TYPE_LE) {
            String msg = "Perangkat " + devName + " terdeteksi sebagai BLE-only (bukan Bluetooth Classic SPP). Coba hapus pairing lalu pair mode Classic (biasanya muncul sebagai dua perangkat).";
            appendLog(msg);
            closeActiveConnection("BLE_ONLY_DEVICE", msg);
            throw new PrinterException("BLE_ONLY_DEVICE", msg);
        }

        // Cancel active discovery cleanly (requires BLUETOOTH_SCAN on Android 12+)
        try {
            if (hasScanPermission() && adapter.isDiscovering()) {
                appendLog("Menghentikan Bluetooth discovery...");
                adapter.cancelDiscovery();
                sleepQuietly(DISCOVERY_SETTLE_MS);
            } else if (hasScanPermission()) {
                adapter.cancelDiscovery();
            }
        } catch (SecurityException e) {
            appendLog("BLUETOOTH_SCAN tidak diberikan, melewati cancelDiscovery.");
        }

        List<ConnectStrategy> strategies = buildStrategies(mac, sdpUuids);
        List<String> failureSummaries = new ArrayList<>();
        boolean sawTimeout = false;

        for (int idx = 0; idx < strategies.size(); idx++) {
            ConnectStrategy st = strategies.get(idx);
            BluetoothSocket candidate = null;
            AtomicBoolean timedOut = new AtomicBoolean(false);
            ScheduledFuture<?> timeoutTask = null;

            try {
                appendLog("[" + (idx + 1) + "/" + strategies.size() + "] Mencoba " + st.label + "...");
                candidate = st.createSocket(device);
                if (candidate == null) {
                    throw new IOException("createSocket mengembalikan null");
                }

                final BluetoothSocket socketRef = candidate;
                timeoutTask = timeoutScheduler.schedule(() -> {
                    timedOut.set(true);
                    appendLog("Timeout " + CONNECT_TIMEOUT_MS + "ms pada " + st.label + ", menutup socket...");
                    closeQuietly(socketRef);
                }, CONNECT_TIMEOUT_MS, TimeUnit.MILLISECONDS);

                candidate.connect();
                timeoutTask.cancel(false);

                if (timedOut.get() || !candidate.isConnected()) {
                    throw new IOException("Socket tidak terhubung (timeout)");
                }

                OutputStream out = candidate.getOutputStream();
                if (out == null) {
                    throw new IOException("OutputStream null");
                }

                synchronized (connectionLock) {
                    activeSocket = candidate;
                    activeOut = out;
                    activeAddress = mac;
                    activeName = devName;
                    activeMethod = st.label;
                    connectionState = "connected";
                    lastErrorCode = "";
                    lastErrorMessage = "";
                }
                savePreferredStrategy(mac, st.id);
                appendLog("BERHASIL terhubung ke " + devName + " via " + st.label);
                emitStatusChange();
                return new ConnectResult(mac, devName, st.label);
            } catch (Exception err) {
                if (timeoutTask != null) timeoutTask.cancel(false);
                closeQuietly(candidate);

                String rawMsg = safeMsg(err);
                if (timedOut.get() || rawMsg.toLowerCase().contains("timeout")) {
                    sawTimeout = true;
                }
                String shortReason = timedOut.get() ? "timeout" : rawMsg;
                appendLog("Gagal " + st.label + ": " + shortReason);
                failureSummaries.add(st.id + ": " + shortReason);

                if (idx < strategies.size() - 1) {
                    sleepQuietly(RETRY_SETTLE_MS);
                }
            }
        }

        // All strategies exhausted
        clearPreferredStrategy(mac);
        String joined = String.join(" | ", failureSummaries);
        String errCode = sawTimeout ? "SOCKET_TIMEOUT" : "SOCKET_CLOSED";
        String userMessage;
        if (sawTimeout) {
            userMessage = "Koneksi RFCOMM ke " + devName + " timeout setelah " + strategies.size()
                + " metode (insecure/secure SPP & channel 1–2). Pastikan printer tidak sedang terkoneksi ke app lain (RawBT/Thermer/HP lain) dan jarak dekat.";
        } else {
            userMessage = "Socket RFCOMM ditolak/tertutup oleh " + devName + " (" + joined
                + "). Kemungkinan printer sedang dipegang app lain (RawBT/Thermer), atau perlu restart printer (matikan 5 detik lalu nyalakan ulang).";
        }
        appendLog("SEMUA metode gagal: " + errCode);
        closeActiveConnection(errCode, userMessage);
        throw new PrinterException(errCode, userMessage);
    }

    private List<ConnectStrategy> buildStrategies(String mac, ParcelUuid[] sdpUuids) {
        List<ConnectStrategy> all = new ArrayList<>();
        // RPP02N & cheap 58mm printers frequently reject encrypted SPP and succeed on insecure RFCOMM
        all.add(new ConnectStrategy("insecure_spp", "Insecure SPP UUID", (dev) ->
            dev.createInsecureRfcommSocketToServiceRecord(SPP_UUID)));
        all.add(new ConnectStrategy("secure_spp", "Secure SPP UUID", (dev) ->
            dev.createRfcommSocketToServiceRecord(SPP_UUID)));
        all.add(new ConnectStrategy("insecure_ch1", "Insecure RFCOMM Ch.1", (dev) ->
            createReflectSocket(dev, "createInsecureRfcommSocket", 1)));
        all.add(new ConnectStrategy("secure_ch1", "Secure RFCOMM Ch.1", (dev) ->
            createReflectSocket(dev, "createRfcommSocket", 1)));
        all.add(new ConnectStrategy("insecure_ch2", "Insecure RFCOMM Ch.2", (dev) ->
            createReflectSocket(dev, "createInsecureRfcommSocket", 2)));
        all.add(new ConnectStrategy("secure_ch2", "Secure RFCOMM Ch.2", (dev) ->
            createReflectSocket(dev, "createRfcommSocket", 2)));

        // Add any non-standard SDP UUID exposed by the device
        if (sdpUuids != null) {
            Set<UUID> extra = new LinkedHashSet<>();
            for (ParcelUuid pu : sdpUuids) {
                if (pu == null || pu.getUuid() == null) continue;
                UUID u = pu.getUuid();
                if (!SPP_UUID.equals(u)) {
                    String s = u.toString().toLowerCase();
                    // Only serial-like / vendor UUIDs (skip audio/hid profiles)
                    if (s.startsWith("00001101") || s.startsWith("0000ff") || !s.endsWith("-0000-1000-8000-00805f9b34fb")) {
                        extra.add(u);
                    }
                }
            }
            for (UUID u : extra) {
                all.add(new ConnectStrategy("sdp_" + u.toString().substring(0, 8), "SDP UUID " + u.toString().substring(0, 8),
                    (dev) -> dev.createInsecureRfcommSocketToServiceRecord(u)));
            }
        }

        // Move previously winning strategy for this MAC to the front
        String preferred = getPreferredStrategy(mac);
        if (preferred != null && !preferred.isEmpty()) {
            for (int i = 0; i < all.size(); i++) {
                if (preferred.equals(all.get(i).id)) {
                    ConnectStrategy win = all.remove(i);
                    all.add(0, win);
                    break;
                }
            }
        }
        return all;
    }

    private BluetoothSocket createReflectSocket(BluetoothDevice device, String methodName, int channel) throws IOException {
        try {
            Method m = device.getClass().getMethod(methodName, int.class);
            Object res = m.invoke(device, channel);
            if (res instanceof BluetoothSocket) {
                return (BluetoothSocket) res;
            }
            throw new IOException(methodName + "(" + channel + ") tidak mengembalikan BluetoothSocket");
        } catch (IOException io) {
            throw io;
        } catch (Exception e) {
            throw new IOException(methodName + "(" + channel + ") gagal: " + safeMsg(e), e);
        }
    }

    private String safeMsg(Throwable t) {
        if (t == null) return "unknown error";
        if (t.getMessage() != null && !t.getMessage().trim().isEmpty()) {
            return t.getMessage().trim();
        }
        if (t.getCause() != null && t.getCause().getMessage() != null) {
            return t.getCause().getMessage().trim();
        }
        return t.getClass().getSimpleName();
    }

    private void sleepQuietly(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException ignored) {
            Thread.currentThread().interrupt();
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

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        if (btReceiver != null && getContext() != null) {
            try {
                getContext().unregisterReceiver(btReceiver);
            } catch (IllegalArgumentException ignored) {
            }
            btReceiver = null;
        }
        synchronized (connectionLock) {
            closeActiveConnectionLocked("", "");
        }
        timeoutScheduler.shutdownNow();
        executor.shutdownNow();
    }

    private interface SocketFactory {
        BluetoothSocket createSocket(BluetoothDevice device) throws IOException;
    }

    private static class ConnectStrategy {
        final String id;
        final String label;
        final SocketFactory factory;

        ConnectStrategy(String id, String label, SocketFactory factory) {
            this.id = id;
            this.label = label;
            this.factory = factory;
        }

        BluetoothSocket createSocket(BluetoothDevice device) throws IOException {
            return factory.createSocket(device);
        }
    }

    private static class ConnectResult {
        final String address;
        final String name;
        final String method;

        ConnectResult(String address, String name, String method) {
            this.address = address;
            this.name = name;
            this.method = method;
        }
    }

    private static class PrinterException extends Exception {
        final String code;

        PrinterException(String code, String message) {
            super(message);
            this.code = code;
        }
    }
}
