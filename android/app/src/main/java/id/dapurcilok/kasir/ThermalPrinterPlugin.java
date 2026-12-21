package id.dapurcilok.kasir;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.BluetoothSocket;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.ParcelUuid;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;
import android.util.Log;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.reflect.Method;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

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

    private static final long CONNECT_TIMEOUT_MS = 8000L;
    private static final long BLE_CONNECT_TIMEOUT_MS = 12000L;
    private static final long BLE_WRITE_TIMEOUT_MS = 1500L;
    private static final long DISCOVERY_SETTLE_MS = 400L;
    private static final long RETRY_SETTLE_MS = 900L;
    private static final int WRITE_CHUNK_SIZE = 256;
    private static final long WRITE_CHUNK_DELAY_MS = 20L;
    private static final long POST_WRITE_FLUSH_WAIT_MS = 180L;

    // Common thermal printer BLE GATT service & characteristic UUIDs (RPP02N, MPT-II, Xprinter, etc.)
    private static final String[] BLE_PRINT_SERVICES = {
        "000018f0-0000-1000-8000-00805f9b34fb",
        "0000ff00-0000-1000-8000-00805f9b34fb",
        "0000ffe0-0000-1000-8000-00805f9b34fb",
        "0000fff0-0000-1000-8000-00805f9b34fb",
        "0000ae30-0000-1000-8000-00805f9b34fb",
        "0000fee7-0000-1000-8000-00805f9b34fb",
        "49535343-fe7d-4ae5-8fa9-9fafd205e455",
        "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
        "e7810a71-73ae-499d-8c15-faa9aef0c3f2"
    };
    private static final String[] BLE_PREF_CHARS = {
        "00002af1-0000-1000-8000-00805f9b34fb",
        "0000ff02-0000-1000-8000-00805f9b34fb",
        "0000ffe1-0000-1000-8000-00805f9b34fb",
        "0000fff2-0000-1000-8000-00805f9b34fb",
        "0000ae01-0000-1000-8000-00805f9b34fb",
        "49535343-8841-43f4-a8d4-ecbe34729bb3",
        "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
    };

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final ExecutorService downloadExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService audioExecutor = Executors.newSingleThreadExecutor();
    private final ScheduledExecutorService timeoutScheduler = Executors.newSingleThreadScheduledExecutor();
    private final Object connectionLock = new Object();
    private final Object ttsLock = new Object();
    private final AtomicBoolean isDownloadingApk = new AtomicBoolean(false);
    private TextToSpeech ttsEngine = null;
    private volatile boolean ttsReady = false;
    private volatile int savedMusicVolume = -1;
    private ScheduledFuture<?> volumeRestoreTask = null;
    private AudioFocusRequest activeAudioFocusRequest = null;

    private BluetoothSocket activeSocket = null;
    private OutputStream activeOut = null;
    private BluetoothGatt activeGatt = null;
    private BluetoothGattCharacteristic activeGattChar = null;
    private volatile CountDownLatch activeBleWriteLatch = null;
    private volatile int activeBleWriteStatus = BluetoothGatt.GATT_SUCCESS;
    private int activeGattMtu = 23;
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

    private boolean isActiveConnectionAliveLocked() {
        boolean sppAlive = activeSocket != null && activeSocket.isConnected() && activeOut != null;
        boolean bleAlive = activeGatt != null && activeGattChar != null;
        return sppAlive || bleAlive;
    }

    private JSObject buildStatusObject() {
        JSObject ret = new JSObject();
        synchronized (connectionLock) {
            boolean actuallyConnected = isActiveConnectionAliveLocked();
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

    @SuppressLint("MissingPermission")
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
        if (activeGatt != null) {
            try {
                activeGatt.disconnect();
            } catch (Exception ignored) {
            }
            try {
                activeGatt.close();
            } catch (Exception ignored) {
            }
            activeGatt = null;
        }
        activeGattChar = null;
        activeGattMtu = 23;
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
            currentConnected = isActiveConnectionAliveLocked();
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

    @SuppressLint("MissingPermission")
    private void writeBytesSafely(byte[] data) throws IOException {
        OutputStream out;
        BluetoothSocket socket;
        BluetoothGatt gatt;
        BluetoothGattCharacteristic gattChar;
        int mtu;
        synchronized (connectionLock) {
            out = activeOut;
            socket = activeSocket;
            gatt = activeGatt;
            gattChar = activeGattChar;
            mtu = activeGattMtu;
        }

        if (gatt != null && gattChar != null) {
            int maxChunk = Math.max(20, Math.min(180, mtu - 3));
            int props = gattChar.getProperties();
            // Prefer WRITE_TYPE_DEFAULT (with ack) when available so chunks never silently drop on HarmonyOS;
            // fall back to WRITE_TYPE_NO_RESPONSE with pacing (avoid waiting on callback that some OEM stacks skip).
            boolean useAck = (props & BluetoothGattCharacteristic.PROPERTY_WRITE) != 0;
            int writeType = useAck
                ? BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
                : BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE;
            appendLog("Mengirim via BLE GATT " + data.length + " byte (chunk " + maxChunk + "B, mtu=" + mtu + ", ack=" + useAck + ")...");
            for (int i = 0; i < data.length; i += maxChunk) {
                int len = Math.min(maxChunk, data.length - i);
                byte[] chunk = new byte[len];
                System.arraycopy(data, i, chunk, 0, len);

                CountDownLatch latch = useAck ? new CountDownLatch(1) : null;
                if (useAck) {
                    activeBleWriteLatch = latch;
                    activeBleWriteStatus = BluetoothGatt.GATT_SUCCESS;
                }

                boolean ok;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    ok = gatt.writeCharacteristic(gattChar, chunk, writeType) == 0;
                } else {
                    gattChar.setWriteType(writeType);
                    gattChar.setValue(chunk);
                    ok = gatt.writeCharacteristic(gattChar);
                }
                if (!ok) {
                    activeBleWriteLatch = null;
                    throw new IOException("BLE writeCharacteristic ditolak pada offset " + i);
                }

                if (useAck) {
                    boolean acked;
                    try {
                        acked = latch.await(BLE_WRITE_TIMEOUT_MS, TimeUnit.MILLISECONDS);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                        activeBleWriteLatch = null;
                        throw new IOException("BLE write terinterupsi");
                    }
                    activeBleWriteLatch = null;

                    if (!acked) {
                        throw new IOException("BLE write timeout pada offset " + i);
                    }
                    if (activeBleWriteStatus != BluetoothGatt.GATT_SUCCESS) {
                        throw new IOException("BLE write status=" + activeBleWriteStatus + " pada offset " + i);
                    }
                } else if (i + maxChunk < data.length) {
                    sleepQuietly(35L);
                }
            }
            sleepQuietly(POST_WRITE_FLUSH_WAIT_MS);
            return;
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
                && isActiveConnectionAliveLocked()
                && mac.equalsIgnoreCase(activeAddress)) {
                appendLog("Menggunakan kembali koneksi aktif ke " + activeName + " (" + activeMethod + ").");
                return new ConnectResult(activeAddress, activeName, activeMethod);
            }
            if (activeSocket != null || activeGatt != null) {
                appendLog("Menutup koneksi lama sebelum membuat koneksi baru...");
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
            appendLog("Perangkat BLE terdeteksi — langsung mencoba koneksi BLE GATT...");
            try {
                return connectBleGatt(device, mac, devName, true);
            } catch (PrinterException bleErr) {
                appendLog("BLE GATT gagal: " + bleErr.getMessage());
                closeActiveConnection(bleErr.code, bleErr.getMessage());
                throw bleErr;
            }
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

        String preferred = getPreferredStrategy(mac);
        if ("ble_gatt".equals(preferred)) {
            appendLog("Mencoba strategi pemenang sebelumnya: BLE GATT...");
            try {
                return connectBleGatt(device, mac, devName, true);
            } catch (PrinterException bleErr) {
                appendLog("BLE GATT gagal, mencoba Classic RFCOMM...");
                clearPreferredStrategy(mac);
            }
        }

        List<ConnectStrategy> allStrategies = buildStrategies(mac, sdpUuids);
        // For DUAL devices, try BLE GATT after core SPP/Ch.1 strategies before slow Ch.2/SDP fallbacks
        boolean isDual = (devType == BluetoothDevice.DEVICE_TYPE_DUAL);
        List<ConnectStrategy> firstBatch = new ArrayList<>();
        List<ConnectStrategy> lateBatch = new ArrayList<>();
        for (ConnectStrategy st : allStrategies) {
            if (isDual && (st.id.contains("ch2") || st.id.startsWith("sdp_"))) {
                lateBatch.add(st);
            } else {
                firstBatch.add(st);
            }
        }

        List<String> failureSummaries = new ArrayList<>();
        boolean sawTimeout = false;

        ConnectResult r1 = tryRfcommBatch(device, mac, devName, firstBatch, failureSummaries);
        if (r1 != null) return r1;
        sawTimeout = failureSummaries.stream().anyMatch(s -> s.toLowerCase().contains("timeout"));

        // Try native BLE GATT early on DUAL devices (RPP02N) — retry once with TRANSPORT_AUTO if GATT fails (e.g. status 133 on Huawei)
        appendLog("Mencoba protokol BLE GATT native (TRANSPORT_LE)...");
        try {
            return connectBleGatt(device, mac, devName, true);
        } catch (PrinterException bleErr) {
            appendLog("BLE GATT (LE) gagal: " + bleErr.getMessage());
            failureSummaries.add("ble_le: " + bleErr.getMessage());
            if (isDual) {
                sleepQuietly(RETRY_SETTLE_MS);
                appendLog("Mencoba ulang BLE GATT (TRANSPORT_AUTO)...");
                try {
                    return connectBleGatt(device, mac, devName, false);
                } catch (PrinterException bleAutoErr) {
                    appendLog("BLE GATT (AUTO) gagal: " + bleAutoErr.getMessage());
                    failureSummaries.add("ble_auto: " + bleAutoErr.getMessage());
                }
            }
        }

        if (!lateBatch.isEmpty()) {
            ConnectResult r2 = tryRfcommBatch(device, mac, devName, lateBatch, failureSummaries);
            if (r2 != null) return r2;
            sawTimeout = sawTimeout || failureSummaries.stream().anyMatch(s -> s.toLowerCase().contains("timeout"));
        }

        // All strategies exhausted
        clearPreferredStrategy(mac);
        String errCode = sawTimeout ? "SOCKET_TIMEOUT" : "SOCKET_CLOSED";
        String userMessage = "Belum bisa terhubung ke " + devName
            + ". Coba matikan printer 5 detik lalu nyalakan lagi, tutup app printer lain (RawBT/Thermer), lalu tekan Sambungkan.";
        appendLog("SEMUA metode (RFCOMM & BLE) gagal: " + errCode + " | " + String.join(" | ", failureSummaries));
        closeActiveConnection(errCode, userMessage);
        throw new PrinterException(errCode, userMessage);
    }

    @SuppressLint("MissingPermission")
    private ConnectResult tryRfcommBatch(
        BluetoothDevice device,
        String mac,
        String devName,
        List<ConnectStrategy> batch,
        List<String> failureSummaries
    ) {
        for (int idx = 0; idx < batch.size(); idx++) {
            ConnectStrategy st = batch.get(idx);
            BluetoothSocket candidate = null;
            AtomicBoolean timedOut = new AtomicBoolean(false);
            ScheduledFuture<?> timeoutTask = null;

            try {
                appendLog("Mencoba " + st.label + "...");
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
                    activeGatt = null;
                    activeGattChar = null;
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
                String shortReason = timedOut.get() ? "timeout" : rawMsg;
                appendLog("Gagal " + st.label + ": " + shortReason);
                failureSummaries.add(st.id + ": " + shortReason);

                if (idx < batch.size() - 1) {
                    sleepQuietly(RETRY_SETTLE_MS);
                }
            }
        }
        return null;
    }

    @SuppressLint("MissingPermission")
    private ConnectResult connectBleGatt(BluetoothDevice device, String mac, String devName, boolean forceLe) throws PrinterException {
        CountDownLatch readyLatch = new CountDownLatch(1);
        CountDownLatch mtuLatch = new CountDownLatch(1);
        AtomicReference<BluetoothGattCharacteristic> foundChar = new AtomicReference<>(null);
        AtomicReference<String> bleError = new AtomicReference<>(null);
        AtomicReference<Integer> negotiatedMtu = new AtomicReference<>(23);

        BluetoothGattCallback cb = new BluetoothGattCallback() {
            @Override
            public void onConnectionStateChange(BluetoothGatt gatt, int status, int newState) {
                if (status != BluetoothGatt.GATT_SUCCESS && newState != BluetoothProfile.STATE_CONNECTED) {
                    bleError.compareAndSet(null, "GATT status " + status);
                    readyLatch.countDown();
                    return;
                }
                if (newState == BluetoothProfile.STATE_CONNECTED) {
                    // IMPORTANT: on Huawei/Android, never call requestMtu() and discoverServices() simultaneously!
                    appendLog("BLE GATT connected, menunggu 350ms lalu discover services...");
                    timeoutScheduler.schedule(() -> {
                        try {
                            if (!gatt.discoverServices()) {
                                bleError.compareAndSet(null, "discoverServices mengembalikan false");
                                readyLatch.countDown();
                            }
                        } catch (Exception e) {
                            bleError.compareAndSet(null, "discoverServices gagal: " + safeMsg(e));
                            readyLatch.countDown();
                        }
                    }, 350L, TimeUnit.MILLISECONDS);
                } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                    CountDownLatch wl = activeBleWriteLatch;
                    if (wl != null) {
                        activeBleWriteStatus = BluetoothGatt.GATT_FAILURE;
                        wl.countDown();
                    }
                    synchronized (connectionLock) {
                        if (activeGatt == gatt) {
                            appendLog("BLE GATT terputus dari " + mac);
                            closeActiveConnectionLocked("SOCKET_DISCONNECTED", "Koneksi printer terputus.");
                            emitStatusChange();
                        }
                    }
                    bleError.compareAndSet(null, "BLE terputus (status " + status + ")");
                    readyLatch.countDown();
                }
            }

            @Override
            public void onServicesDiscovered(BluetoothGatt gatt, int status) {
                if (status != BluetoothGatt.GATT_SUCCESS) {
                    bleError.compareAndSet(null, "Services discovery gagal (" + status + ")");
                    readyLatch.countDown();
                    return;
                }
                BluetoothGattCharacteristic chosen = pickBlePrintCharacteristic(gatt.getServices());
                if (chosen == null) {
                    bleError.compareAndSet(null, "Tidak menemukan karakteristik cetak BLE");
                } else {
                    foundChar.set(chosen);
                }
                readyLatch.countDown();
            }

            @Override
            public void onMtuChanged(BluetoothGatt gatt, int mtu, int status) {
                if (status == BluetoothGatt.GATT_SUCCESS && mtu >= 23) {
                    negotiatedMtu.set(mtu);
                    appendLog("BLE MTU dinegosiasi: " + mtu);
                }
                mtuLatch.countDown();
            }

            @Override
            public void onCharacteristicWrite(BluetoothGatt gatt, BluetoothGattCharacteristic characteristic, int status) {
                activeBleWriteStatus = status;
                CountDownLatch wl = activeBleWriteLatch;
                if (wl != null) {
                    wl.countDown();
                }
            }
        };

        BluetoothGatt gatt;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                int transport = forceLe ? BluetoothDevice.TRANSPORT_LE : BluetoothDevice.TRANSPORT_AUTO;
                gatt = device.connectGatt(getContext(), false, cb, transport);
            } else {
                gatt = device.connectGatt(getContext(), false, cb);
            }
        } catch (Exception e) {
            throw new PrinterException("BLE_FAILED", "Gagal memulai koneksi BLE: " + safeMsg(e));
        }

        if (gatt == null) {
            throw new PrinterException("BLE_FAILED", "connectGatt mengembalikan null.");
        }

        boolean finished;
        try {
            finished = readyLatch.await(BLE_CONNECT_TIMEOUT_MS, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            finished = false;
            Thread.currentThread().interrupt();
        }

        BluetoothGattCharacteristic ch = foundChar.get();
        if (!finished || ch == null) {
            try { gatt.disconnect(); } catch (Exception ignored) {}
            try { gatt.close(); } catch (Exception ignored) {}
            String why = !finished ? "timeout" : (bleError.get() != null ? bleError.get() : "karakteristik tidak cocok");
            throw new PrinterException("BLE_FAILED", why);
        }

        // Negotiate larger MTU strictly AFTER services discovery completes
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            try {
                if (gatt.requestMtu(247)) {
                    mtuLatch.await(1500L, TimeUnit.MILLISECONDS);
                }
            } catch (Exception ignored) {
            }
        }

        synchronized (connectionLock) {
            activeSocket = null;
            activeOut = null;
            activeGatt = gatt;
            activeGattChar = ch;
            activeGattMtu = negotiatedMtu.get();
            activeAddress = mac;
            activeName = devName;
            activeMethod = "BLE GATT";
            connectionState = "connected";
            lastErrorCode = "";
            lastErrorMessage = "";
        }
        savePreferredStrategy(mac, "ble_gatt");
        appendLog("BERHASIL terhubung ke " + devName + " via BLE GATT (" + ch.getUuid().toString().substring(0, 8) + ", mtu=" + activeGattMtu + ")");
        emitStatusChange();
        return new ConnectResult(mac, devName, "BLE GATT");
    }

    private BluetoothGattCharacteristic pickBlePrintCharacteristic(List<BluetoothGattService> services) {
        if (services == null) return null;
        List<BluetoothGattCharacteristic> knownSvcWritable = new ArrayList<>();
        List<BluetoothGattCharacteristic> fallbackWritable = new ArrayList<>();
        for (BluetoothGattService svc : services) {
            String sUuid = svc.getUuid() != null ? svc.getUuid().toString().toLowerCase() : "";
            boolean isStdSkip = sUuid.startsWith("00001800-") || sUuid.startsWith("00001801-") || sUuid.startsWith("0000180a-");
            boolean knownSvc = false;
            for (String target : BLE_PRINT_SERVICES) {
                if (target.equalsIgnoreCase(sUuid)) {
                    knownSvc = true;
                    break;
                }
            }
            List<String> chLog = new ArrayList<>();
            for (BluetoothGattCharacteristic ch : svc.getCharacteristics()) {
                int props = ch.getProperties();
                boolean canWrite = (props & (BluetoothGattCharacteristic.PROPERTY_WRITE
                    | BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE)) != 0;
                String cUuid = ch.getUuid() != null ? ch.getUuid().toString().toLowerCase() : "";
                chLog.add((cUuid.length() >= 8 ? cUuid.substring(0, 8) : cUuid) + (canWrite ? "(W)" : "(R)"));
                if (!canWrite || isStdSkip) continue;
                for (String pref : BLE_PREF_CHARS) {
                    if (pref.equalsIgnoreCase(cUuid)) {
                        appendLog("BLE cocok pref char: " + cUuid.substring(0, 8) + " pada svc " + sUuid.substring(0, 8));
                        return ch;
                    }
                }
                if (knownSvc) knownSvcWritable.add(ch);
                else fallbackWritable.add(ch);
            }
            appendLog("BLE svc " + (sUuid.length() >= 8 ? sUuid.substring(0, 8) : sUuid) + ": " + String.join(",", chLog));
        }
        if (!knownSvcWritable.isEmpty()) return knownSvcWritable.get(0);
        return fallbackWritable.isEmpty() ? null : fallbackWritable.get(0);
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

    @PluginMethod
    public void downloadAndInstallApk(PluginCall call) {
        final String urlStr = call.getString("url");
        if (urlStr == null || !urlStr.startsWith("https://")) {
            call.reject("URL unduhan APK tidak valid.");
            return;
        }
        String lower = urlStr.toLowerCase();
        if (!lower.contains("github.com") && !lower.contains("githubusercontent.com")) {
            call.reject("Sumber unduhan APK tidak diizinkan.");
            return;
        }

        // Android 8+ requires explicit "Install unknown apps" permission per app
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                if (!getContext().getPackageManager().canRequestPackageInstalls()) {
                    Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getContext().getPackageName())
                    );
                    permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(permIntent);
                    JSObject ret = new JSObject();
                    ret.put("ok", false);
                    ret.put("needsPermission", true);
                    ret.put("message", "Aktifkan izin 'Instal aplikasi dari sumber ini', lalu tekan Update lagi.");
                    call.resolve(ret);
                    return;
                }
            } catch (Exception ignored) {
            }
        }

        if (!isDownloadingApk.compareAndSet(false, true)) {
            call.reject("Unduhan APK sedang berjalan.");
            return;
        }

        downloadExecutor.execute(() -> {
            HttpURLConnection conn = null;
            InputStream in = null;
            FileOutputStream fos = null;
            try {
                emitApkProgress("downloading", 0, 0, 0);
                conn = openFollowedConnection(urlStr, 6);
                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) {
                    throw new IOException("Server menolak unduhan (HTTP " + code + ").");
                }

                long totalBytes = conn.getContentLengthLong();
                File updatesDir = new File(getContext().getCacheDir(), "updates");
                if (!updatesDir.exists() && !updatesDir.mkdirs()) {
                    throw new IOException("Gagal menyiapkan folder cache update.");
                }
                File tempFile = new File(updatesDir, "KasirDapurCilok.apk.part");
                File apkFile = new File(updatesDir, "KasirDapurCilok.apk");
                if (tempFile.exists()) tempFile.delete();

                in = conn.getInputStream();
                fos = new FileOutputStream(tempFile);
                byte[] buffer = new byte[16 * 1024];
                long downloaded = 0;
                int lastPercent = -1;
                long lastEmitMs = 0;
                int read;
                while ((read = in.read(buffer)) != -1) {
                    fos.write(buffer, 0, read);
                    downloaded += read;
                    long now = System.currentTimeMillis();
                    int pct = totalBytes > 0 ? (int) Math.min(100, (downloaded * 100L) / totalBytes) : -1;
                    if (pct != lastPercent || now - lastEmitMs >= 180) {
                        lastPercent = pct;
                        lastEmitMs = now;
                        emitApkProgress("downloading", pct, downloaded, totalBytes);
                    }
                }
                fos.flush();
                fos.close();
                fos = null;
                in.close();
                in = null;

                // Validate ZIP/APK magic bytes ("PK")
                if (tempFile.length() < 10240) {
                    tempFile.delete();
                    throw new IOException("File APK yang diunduh terlalu kecil / rusak.");
                }
                try (FileInputStream check = new FileInputStream(tempFile)) {
                    int b0 = check.read();
                    int b1 = check.read();
                    if (b0 != 0x50 || b1 != 0x4B) {
                        tempFile.delete();
                        throw new IOException("File yang diunduh bukan APK valid.");
                    }
                }

                if (apkFile.exists()) apkFile.delete();
                if (!tempFile.renameTo(apkFile)) {
                    throw new IOException("Gagal memindahkan file APK update.");
                }

                emitApkProgress("installing", 100, downloaded, totalBytes > 0 ? totalBytes : downloaded);
                Uri apkUri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    apkFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(installIntent);

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("bytes", apkFile.length());
                call.resolve(ret);
            } catch (Exception e) {
                emitApkProgress("error", 0, 0, 0);
                call.reject("Gagal mengunduh update APK: " + safeMsg(e));
            } finally {
                isDownloadingApk.set(false);
                if (in != null) {
                    try { in.close(); } catch (IOException ignored) {}
                }
                if (fos != null) {
                    try { fos.close(); } catch (IOException ignored) {}
                }
                if (conn != null) {
                    conn.disconnect();
                }
            }
        });
    }

    private HttpURLConnection openFollowedConnection(String startUrl, int maxRedirects) throws IOException {
        String current = startUrl;
        for (int i = 0; i <= maxRedirects; i++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "KasirDapurCilok-Android");
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_TEMP
                || code == HttpURLConnection.HTTP_MOVED_PERM
                || code == HttpURLConnection.HTTP_SEE_OTHER
                || code == 307
                || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.trim().isEmpty()) {
                    throw new IOException("Redirect unduhan tanpa Location header.");
                }
                current = new URL(new URL(current), loc.trim()).toString();
                continue;
            }
            return conn;
        }
        throw new IOException("Terlalu banyak redirect saat mengunduh APK.");
    }

    private void emitApkProgress(String phase, int percent, long downloadedBytes, long totalBytes) {
        JSObject obj = new JSObject();
        obj.put("phase", phase);
        obj.put("percent", percent);
        obj.put("downloadedBytes", downloadedBytes);
        obj.put("totalBytes", totalBytes);
        notifyListeners("apkDownloadProgress", obj);
    }

    @PluginMethod
    public void speakQueue(PluginCall call) {
        final String text = call.getString("text");
        if (text == null || text.trim().isEmpty()) {
            call.reject("Teks panggilan kosong.");
            return;
        }
        final float rate = Math.max(0.6f, Math.min(1.4f, call.getFloat("rate", 0.92f)));
        final boolean boostVolume = call.getBoolean("boostVolume", true);
        final boolean playChime = call.getBoolean("chime", true);

        audioExecutor.execute(() -> {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            requestAnnouncementAudioFocus(am);
            if (boostVolume) {
                boostMusicVolume(am);
            }
            if (playChime) {
                playLoudDoorbellChime();
            }

            boolean initOk = ensureTtsReady();
            if (!initOk) {
                scheduleVolumeRestore(am, 400L);
                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("voiceReady", false);
                ret.put("message", "Suara Indonesia belum siap di perangkat — lonceng diputar.");
                call.resolve(ret);
                return;
            }

            synchronized (ttsLock) {
                try {
                    ttsEngine.setSpeechRate(rate);
                    ttsEngine.setPitch(1.0f);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                        AudioAttributes attrs = new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                            .build();
                        ttsEngine.setAudioAttributes(attrs);
                        Bundle params = new Bundle();
                        params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
                        params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC);
                        String uttId = "queue_" + System.currentTimeMillis();
                        ttsEngine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                            @Override
                            public void onStart(String utteranceId) {
                            }

                            @Override
                            public void onDone(String utteranceId) {
                                scheduleVolumeRestore(am, 350L);
                            }

                            @Override
                            public void onError(String utteranceId) {
                                scheduleVolumeRestore(am, 350L);
                            }
                        });
                        ttsEngine.speak(text.trim(), TextToSpeech.QUEUE_FLUSH, params, uttId);
                    } else {
                        java.util.HashMap<String, String> params = new java.util.HashMap<>();
                        params.put(TextToSpeech.Engine.KEY_PARAM_VOLUME, "1.0");
                        params.put(TextToSpeech.Engine.KEY_PARAM_STREAM, String.valueOf(AudioManager.STREAM_MUSIC));
                        ttsEngine.speak(text.trim(), TextToSpeech.QUEUE_FLUSH, params);
                    }
                    // Safety restore timer in case an OEM TTS engine never invokes onDone
                    scheduleVolumeRestore(am, 12000L);
                    JSObject ret = new JSObject();
                    ret.put("ok", true);
                    ret.put("voiceReady", true);
                    call.resolve(ret);
                } catch (Exception e) {
                    scheduleVolumeRestore(am, 200L);
                    call.reject("Gagal memutar suara panggilan: " + safeMsg(e));
                }
            }
        });
    }

    private boolean ensureTtsReady() {
        synchronized (ttsLock) {
            if (ttsEngine != null && ttsReady) {
                return true;
            }
        }
        CountDownLatch latch = new CountDownLatch(1);
        AtomicBoolean ok = new AtomicBoolean(false);
        try {
            final TextToSpeech[] holder = new TextToSpeech[1];
            holder[0] = new TextToSpeech(getContext(), (status) -> {
                if (status == TextToSpeech.SUCCESS && holder[0] != null) {
                    int langRes = holder[0].setLanguage(new Locale("id", "ID"));
                    if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                        // Fall back to default Indonesian / Malay / device language so it still speaks!
                        langRes = holder[0].setLanguage(new Locale("id"));
                        if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                            holder[0].setLanguage(Locale.getDefault());
                        }
                    }
                    ok.set(true);
                }
                latch.countDown();
            });
            boolean finished = latch.await(4500L, TimeUnit.MILLISECONDS);
            if (finished && ok.get()) {
                synchronized (ttsLock) {
                    ttsEngine = holder[0];
                    ttsReady = true;
                }
                return true;
            }
            if (holder[0] != null) {
                try { holder[0].shutdown(); } catch (Exception ignored) {}
            }
        } catch (Exception e) {
            Log.w(TAG, "Init TTS gagal: " + e.getMessage());
        }
        return false;
    }

    private void boostMusicVolume(AudioManager am) {
        if (am == null) return;
        try {
            if (volumeRestoreTask != null) {
                volumeRestoreTask.cancel(false);
                volumeRestoreTask = null;
            }
            int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            int cur = am.getStreamVolume(AudioManager.STREAM_MUSIC);
            if (savedMusicVolume < 0) {
                savedMusicVolume = cur;
            }
            if (max > 0 && cur < max) {
                am.setStreamVolume(AudioManager.STREAM_MUSIC, max, 0);
            }
        } catch (Exception ignored) {
        }
    }

    private void scheduleVolumeRestore(AudioManager am, long delayMs) {
        if (am == null) return;
        if (volumeRestoreTask != null) {
            volumeRestoreTask.cancel(false);
        }
        volumeRestoreTask = timeoutScheduler.schedule(() -> {
            try {
                if (savedMusicVolume >= 0) {
                    am.setStreamVolume(AudioManager.STREAM_MUSIC, savedMusicVolume, 0);
                    savedMusicVolume = -1;
                }
            } catch (Exception ignored) {
            }
            abandonAnnouncementAudioFocus(am);
        }, delayMs, TimeUnit.MILLISECONDS);
    }

    private void requestAnnouncementAudioFocus(AudioManager am) {
        if (am == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build();
                activeAudioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                    .setAudioAttributes(attrs)
                    .build();
                am.requestAudioFocus(activeAudioFocusRequest);
            } else {
                am.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
            }
        } catch (Exception ignored) {
        }
    }

    private void abandonAnnouncementAudioFocus(AudioManager am) {
        if (am == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && activeAudioFocusRequest != null) {
                am.abandonAudioFocusRequest(activeAudioFocusRequest);
                activeAudioFocusRequest = null;
            } else {
                am.abandonAudioFocus(null);
            }
        } catch (Exception ignored) {
        }
    }

    private void playLoudDoorbellChime() {
        // Bright "TING-TONG" chime tuned in 880–1760Hz where tablet speakers are physically loudest
        int sampleRate = 22050;
        double dur1 = 0.22;
        double dur2 = 0.34;
        double gap = 0.04;
        int n1 = (int) (sampleRate * dur1);
        int ng = (int) (sampleRate * gap);
        int n2 = (int) (sampleRate * dur2);
        int total = n1 + ng + n2;
        short[] pcm = new short[total];

        fillBellNote(pcm, 0, n1, sampleRate, 1318.51);       // E6
        fillBellNote(pcm, n1 + ng, n2, sampleRate, 1046.50); // C6

        AudioTrack track = null;
        try {
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            AudioFormat format = new AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setSampleRate(sampleRate)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build();
            int bufBytes = pcm.length * 2;
            track = new AudioTrack(attrs, format, bufBytes, AudioTrack.MODE_STATIC, AudioManager.AUDIO_SESSION_ID_GENERATE);
            track.write(pcm, 0, pcm.length);
            track.setVolume(1.0f);
            track.play();
            sleepQuietly((long) ((dur1 + gap + dur2) * 1000) + 90L);
        } catch (Exception ignored) {
        } finally {
            if (track != null) {
                try { track.stop(); } catch (Exception ignored) {}
                try { track.release(); } catch (Exception ignored) {}
            }
        }
    }

    private void fillBellNote(short[] pcm, int offset, int length, int sampleRate, double freq) {
        for (int i = 0; i < length; i++) {
            double t = (double) i / sampleRate;
            double attack = Math.min(1.0, i / (sampleRate * 0.008));
            double decay = Math.exp(-5.2 * t);
            double wave = 0.72 * Math.sin(2.0 * Math.PI * freq * t)
                + 0.28 * Math.sin(2.0 * Math.PI * (freq * 1.5) * t);
            double sample = wave * attack * decay * 0.92;
            pcm[offset + i] = (short) Math.max(-32767, Math.min(32767, (int) (sample * 32767)));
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
        synchronized (ttsLock) {
            if (ttsEngine != null) {
                try { ttsEngine.stop(); } catch (Exception ignored) {}
                try { ttsEngine.shutdown(); } catch (Exception ignored) {}
                ttsEngine = null;
                ttsReady = false;
            }
        }
        timeoutScheduler.shutdownNow();
        downloadExecutor.shutdownNow();
        audioExecutor.shutdownNow();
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
