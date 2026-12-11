import { Platform, PermissionsAndroid } from 'react-native';

export type BluetoothConnectionState = 'disconnected' | 'scanning' | 'connecting' | 'connected';
export type BluetoothTransport = 'ble-gatt' | 'bt-serial';

export interface BluetoothDeviceEntry {
  id: string;
  name: string;
  transport: BluetoothTransport;
  connected: boolean;
  compatible: boolean;
  compatibilityNote: string;
  protocol: string;
  manufacturer?: string;
  modelNumber?: string;
  firmwareRevision?: string;
  batteryLevel?: number | null;
  services: string[];
  rawDevice?: any;
  gattServer?: any;
  serialPort?: any;
}

export interface ObdPidTelemetry {
  voltageV: number | null;
  coolantTempC: number | null;
  rpm: number | null;
  dtcCount: number | null;
  engineLoadPct: number | null;
  protocolLabel: string | null;
  hasLiveObdStream: boolean;
}

export interface ObdPairResult {
  status: 'connected' | 'incompatible' | 'cancelled' | 'unsupported' | 'permission_denied' | 'error';
  device?: BluetoothDeviceEntry;
  telemetry?: ObdPidTelemetry;
  message: string;
}

const KNOWN_OBD_SERVICE_UUIDS = [
  'battery_service',
  'device_information',
  'generic_access',
  'generic_attribute',
  '0000fff0-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
];

// Matches any BLE device advertising a human-readable ASCII name OR an OBD-II UART service,
// preventing Chrome/Edge from flooding the picker with unnamed "Unknown or unsupported device (MAC)" beacons.
const ALPHANUMERIC_NAME_PREFIXES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  .split('')
  .map((ch) => ({ namePrefix: ch }));

const OBD_SERVICE_AND_PREFIX_FILTERS = [
  { services: ['0000fff0-0000-1000-8000-00805f9b34fb'] },
  { services: ['0000ffe0-0000-1000-8000-00805f9b34fb'] },
  { services: ['6e400001-b5a3-f393-e0a9-e50e24dcca9e'] },
  { services: ['49535343-fe7d-4ae5-8fa9-9fafd205e455'] },
  { services: ['e7810a71-73ae-499d-8c15-faa9aef0c3f2'] },
  { services: ['battery_service'] },
];

const NAMED_AND_OBD_FILTERS = [
  ...OBD_SERVICE_AND_PREFIX_FILTERS,
  ...ALPHANUMERIC_NAME_PREFIXES,
];

const UART_PROFILES = [
  {
    service: '0000fff0-0000-1000-8000-00805f9b34fb',
    writeUuids: ['0000fff2-0000-1000-8000-00805f9b34fb', '0000fff1-0000-1000-8000-00805f9b34fb'],
    notifyUuids: ['0000fff1-0000-1000-8000-00805f9b34fb'],
  },
  {
    service: '0000ffe0-0000-1000-8000-00805f9b34fb',
    writeUuids: ['0000ffe1-0000-1000-8000-00805f9b34fb'],
    notifyUuids: ['0000ffe1-0000-1000-8000-00805f9b34fb'],
  },
  {
    service: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
    writeUuids: ['6e400002-b5a3-f393-e0a9-e50e24dcca9e'],
    notifyUuids: ['6e400003-b5a3-f393-e0a9-e50e24dcca9e'],
  },
  {
    service: '49535343-fe7d-4ae5-8fa9-9fafd205e455',
    writeUuids: ['49535343-8841-43f4-a8d4-ecbe34729bb3'],
    notifyUuids: ['49535343-1e4d-4bd9-ba61-23c647249616'],
  },
  {
    service: 'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
    writeUuids: ['bef8d6c9-9c21-4c9e-b632-bd58c1009f9f'],
    notifyUuids: ['bef8d6c9-9c21-4c9e-b632-bd58c1009f9f'],
  },
];

const EMPTY_TELEMETRY: ObdPidTelemetry = {
  voltageV: null,
  coolantTempC: null,
  rpm: null,
  dtcCount: null,
  engineLoadPct: null,
  protocolLabel: null,
  hasLiveObdStream: false,
};

export function isWebBluetoothSupported(): boolean {
  return Platform.OS === 'web' && typeof navigator !== 'undefined' && !!(navigator as any).bluetooth;
}

export function isWebSerialSupported(): boolean {
  return Platform.OS === 'web' && typeof navigator !== 'undefined' && !!(navigator as any).serial;
}

export async function checkBluetoothAvailability(): Promise<{
  available: boolean;
  reason?: string;
}> {
  if (Platform.OS !== 'web') {
    const granted = await requestMobileBluetoothPermissions();
    return {
      available: granted,
      reason: granted
        ? 'Native Bluetooth permissions granted (requires EAS Dev Client with BLE driver for scanning).'
        : 'Bluetooth permission denied in device settings.',
    };
  }

  if (!isWebBluetoothSupported()) {
    return {
      available: false,
      reason: 'Web Bluetooth API is unavailable in this browser/context. Use Chrome or Edge on localhost or HTTPS.',
    };
  }

  try {
    const bt = (navigator as any).bluetooth;
    if (typeof bt.getAvailability === 'function') {
      const available = await bt.getAvailability();
      return {
        available: !!available,
        reason: available
          ? 'Bluetooth LE radio is active.'
          : 'Bluetooth adapter is turned off or missing on this computer.',
      };
    }
    return { available: true, reason: 'Web Bluetooth API ready.' };
  } catch {
    return { available: true, reason: 'Web Bluetooth API ready.' };
  }
}

export async function requestMobileBluetoothPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  try {
    const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : parseInt(String(Platform.Version), 10) || 33;
    if (apiLevel >= 31) {
      const scanPerm = PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN;
      const connectPerm = PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT;
      const granted = await PermissionsAndroid.requestMultiple([
        scanPerm,
        connectPerm,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);
      return (
        granted[scanPerm] === PermissionsAndroid.RESULTS.GRANTED &&
        granted[connectPerm] === PermissionsAndroid.RESULTS.GRANTED
      );
    }
    const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

/**
 * Returns Bluetooth LE & Classic Serial devices that have already been permitted
 * in this browser session/origin (no hardcoded or simulated devices).
 */
export async function listPermittedBluetoothDevices(): Promise<BluetoothDeviceEntry[]> {
  const entries: BluetoothDeviceEntry[] = [];

  if (Platform.OS !== 'web') {
    return entries;
  }

  if (isWebBluetoothSupported()) {
    try {
      const bt = (navigator as any).bluetooth;
      if (typeof bt.getDevices === 'function') {
        const bleDevices: any[] = await bt.getDevices();
        for (const d of bleDevices) {
          entries.push({
            id: d.id || `ble-${entries.length + 1}`,
            name: d.name || `Bluetooth Device (${String(d.id || '').slice(0, 8)})`,
            transport: 'ble-gatt',
            connected: !!d.gatt?.connected,
            compatible: false,
            compatibilityNote: 'Tap to check OBD-II compatibility',
            protocol: 'Bluetooth Low Energy (GATT)',
            batteryLevel: null,
            services: [],
            rawDevice: d,
            gattServer: d.gatt?.connected ? d.gatt : undefined,
          });
        }
      }
    } catch {
      // Browser may restrict getDevices without flag/permission
    }
  }

  if (isWebSerialSupported()) {
    try {
      const serial = (navigator as any).serial;
      if (typeof serial.getPorts === 'function') {
        const ports: any[] = await serial.getPorts();
        ports.forEach((port, idx) => {
          const info = typeof port.getInfo === 'function' ? port.getInfo() : {};
          const vid = info.usbVendorId ? `VID:${info.usbVendorId.toString(16).toUpperCase()}` : null;
          const pid = info.usbProductId ? `PID:${info.usbProductId.toString(16).toUpperCase()}` : null;
          const labelParts = [vid, pid].filter(Boolean).join(' ');
          entries.push({
            id: `serial-${idx}-${labelParts || 'port'}`,
            name: labelParts ? `Serial OBD Port (${labelParts})` : `Bluetooth SPP / Serial Port #${idx + 1}`,
            transport: 'bt-serial',
            connected: !!(port.readable && port.writable),
            compatible: true,
            compatibilityNote: 'Serial SPP / ELM327 COM port',
            protocol: 'Serial SPP / ELM327',
            batteryLevel: null,
            services: ['ELM327 AT Serial'],
            serialPort: port,
          });
        });
      }
    } catch {
      // Ignore serial permission errors
    }
  }

  return entries;
}

function decodeAsciiString(dataView: DataView): string {
  const bytes = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] !== 0) out += String.fromCharCode(bytes[i]);
  }
  return out.trim();
}

async function readCharacteristicText(service: any, uuid: string): Promise<string | undefined> {
  try {
    const ch = await service.getCharacteristic(uuid);
    const val: DataView = await ch.readValue();
    const txt = decodeAsciiString(val);
    return txt || undefined;
  } catch {
    return undefined;
  }
}

function formatServiceLabel(uuid: string): string {
  const u = uuid.toLowerCase();
  if (u === '0000180f-0000-1000-8000-00805f9b34fb' || u === 'battery_service') return 'Battery Service (0x180F)';
  if (u === '0000180a-0000-1000-8000-00805f9b34fb' || u === 'device_information') return 'Device Info (0x180A)';
  if (u === '00001800-0000-1000-8000-00805f9b34fb' || u === 'generic_access') return 'Generic Access (0x1800)';
  if (u === '00001801-0000-1000-8000-00805f9b34fb' || u === 'generic_attribute') return 'Generic Attribute (0x1801)';
  if (u.startsWith('0000fff0')) return 'OBD BLE UART (FFF0)';
  if (u.startsWith('0000ffe0')) return 'BLE UART (FFE0)';
  if (u.startsWith('6e400001')) return 'Nordic UART (NUS)';
  if (u.startsWith('49535343')) return 'ISSC Transparent UART';
  if (u.startsWith('e7810a71')) return 'OBDLink BLE UART';
  return uuid.length > 16 ? `${uuid.slice(0, 8).toUpperCase()}…` : uuid;
}

function parseElm327PidBytes(pidHex: string, rawText: string): number[] | null {
  const cleaned = rawText
    .replace(/\r|\n|>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  if (!cleaned || cleaned.includes('NO DATA') || cleaned.includes('ERROR') || cleaned.includes('UNABLE TO CONNECT')) {
    return null;
  }
  const tokens = cleaned.split(' ').filter((t) => /^[0-9A-F]{2}$/.test(t));
  const modeNum = parseInt(pidHex.slice(0, 2), 16) + 0x40;
  const expectedMode = modeNum.toString(16).toUpperCase().padStart(2, '0');
  const expectedPid = pidHex.slice(2, 4).toUpperCase();

  for (let i = 0; i < tokens.length - 2; i++) {
    if (tokens[i] === expectedMode && tokens[i + 1] === expectedPid) {
      return tokens.slice(i + 2).map((h) => parseInt(h, 16));
    }
  }
  return null;
}

async function queryElm327OverBleGatt(server: any): Promise<ObdPidTelemetry> {
  for (const profile of UART_PROFILES) {
    let service: any = null;
    try {
      service = await server.getPrimaryService(profile.service);
    } catch {
      continue;
    }

    let writeChar: any = null;
    for (const w of profile.writeUuids) {
      try {
        writeChar = await service.getCharacteristic(w);
        break;
      } catch {}
    }

    let notifyChar: any = null;
    for (const n of profile.notifyUuids) {
      try {
        notifyChar = await service.getCharacteristic(n);
        break;
      } catch {}
    }

    if (!writeChar || !notifyChar) continue;

    let buffer = '';
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();

    const onValueChanged = (event: any) => {
      const value: DataView | undefined = event?.target?.value;
      if (value) {
        buffer += decoder.decode(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
      }
    };

    try {
      await notifyChar.startNotifications();
      notifyChar.addEventListener('characteristicvaluechanged', onValueChanged);

      const sendCommand = async (cmd: string, waitMs = 450): Promise<string> => {
        buffer = '';
        const payload = encoder.encode(`${cmd}\r`);
        if (typeof writeChar.writeValueWithoutResponse === 'function' && writeChar.properties?.writeWithoutResponse) {
          await writeChar.writeValueWithoutResponse(payload);
        } else {
          await writeChar.writeValue(payload);
        }

        const deadline = Date.now() + waitMs;
        while (Date.now() < deadline) {
          if (buffer.includes('>')) break;
          await new Promise((r) => setTimeout(r, 40));
        }
        return buffer;
      };

      const atzResp = await sendCommand('ATZ', 650);
      await sendCommand('ATE0', 250);
      const atrVResp = await sendCommand('ATRV', 350);
      const dpnResp = await sendCommand('ATDP', 350);
      const rpmResp = await sendCommand('010C', 450);
      const coolantResp = await sendCommand('0105', 450);
      const dtcResp = await sendCommand('0101', 450);
      const loadResp = await sendCommand('0104', 450);

      const voltMatch = atrVResp.match(/(\d+(?:\.\d+)?)\s*V/i);
      const rpmBytes = parseElm327PidBytes('010C', rpmResp);
      const coolantBytes = parseElm327PidBytes('0105', coolantResp);
      const dtcBytes = parseElm327PidBytes('0101', dtcResp);
      const loadBytes = parseElm327PidBytes('0104', loadResp);

      const cleanProto = dpnResp.replace(/\r|\n|>/g, ' ').replace(/\s+/g, ' ').trim();

      return {
        voltageV: voltMatch ? Number(voltMatch[1]) : null,
        rpm: rpmBytes && rpmBytes.length >= 2 ? Math.round(((rpmBytes[0] * 256) + rpmBytes[1]) / 4) : null,
        coolantTempC: coolantBytes && coolantBytes.length >= 1 ? coolantBytes[0] - 40 : null,
        dtcCount: dtcBytes && dtcBytes.length >= 1 ? (dtcBytes[0] & 0x7f) : null,
        engineLoadPct: loadBytes && loadBytes.length >= 1 ? Math.round((loadBytes[0] * 100) / 255) : null,
        protocolLabel: cleanProto && !cleanProto.includes('?') ? cleanProto : (atzResp.includes('ELM') ? 'ELM327 BLE GATT' : null),
        hasLiveObdStream: !!(voltMatch || rpmBytes || coolantBytes || dtcBytes || loadBytes || atzResp.includes('ELM')),
      };
    } catch {
      return { ...EMPTY_TELEMETRY };
    } finally {
      try {
        notifyChar.removeEventListener('characteristicvaluechanged', onValueChanged);
        await notifyChar.stopNotifications();
      } catch {}
    }
  }

  return { ...EMPTY_TELEMETRY };
}

async function queryElm327OverSerialPort(port: any): Promise<ObdPidTelemetry> {
  if (!port) return { ...EMPTY_TELEMETRY };

  try {
    if (!port.readable || !port.writable) {
      await port.open({ baudRate: 38400 });
    }
  } catch (err: any) {
    if (!port.readable || !port.writable) {
      throw err;
    }
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const writer = port.writable.getWriter();
  const reader = port.readable.getReader();

  const sendSerialCmd = async (cmd: string, timeoutMs = 450): Promise<string> => {
    await writer.write(encoder.encode(`${cmd}\r`));
    let out = '';
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const res = await Promise.race([
        reader.read(),
        new Promise<{ value?: Uint8Array; done: boolean }>((resolve) =>
          setTimeout(() => resolve({ value: undefined, done: false }), 80)
        ),
      ]);
      if (res.value) {
        out += decoder.decode(res.value, { stream: true });
        if (out.includes('>')) break;
      }
      if (res.done) break;
    }
    return out;
  };

  try {
    const atzResp = await sendSerialCmd('ATZ', 650);
    await sendSerialCmd('ATE0', 250);
    const atrVResp = await sendSerialCmd('ATRV', 350);
    const dpnResp = await sendSerialCmd('ATDP', 350);
    const rpmResp = await sendSerialCmd('010C', 450);
    const coolantResp = await sendSerialCmd('0105', 450);
    const dtcResp = await sendSerialCmd('0101', 450);
    const loadResp = await sendSerialCmd('0104', 450);

    const voltMatch = atrVResp.match(/(\d+(?:\.\d+)?)\s*V/i);
    const rpmBytes = parseElm327PidBytes('010C', rpmResp);
    const coolantBytes = parseElm327PidBytes('0105', coolantResp);
    const dtcBytes = parseElm327PidBytes('0101', dtcResp);
    const loadBytes = parseElm327PidBytes('0104', loadResp);
    const cleanProto = dpnResp.replace(/\r|\n|>/g, ' ').replace(/\s+/g, ' ').trim();

    return {
      voltageV: voltMatch ? Number(voltMatch[1]) : null,
      rpm: rpmBytes && rpmBytes.length >= 2 ? Math.round(((rpmBytes[0] * 256) + rpmBytes[1]) / 4) : null,
      coolantTempC: coolantBytes && coolantBytes.length >= 1 ? coolantBytes[0] - 40 : null,
      dtcCount: dtcBytes && dtcBytes.length >= 1 ? (dtcBytes[0] & 0x7f) : null,
      engineLoadPct: loadBytes && loadBytes.length >= 1 ? Math.round((loadBytes[0] * 100) / 255) : null,
      protocolLabel: cleanProto && !cleanProto.includes('?') ? cleanProto : (atzResp.includes('ELM') ? 'ELM327 Serial SPP' : null),
      hasLiveObdStream: !!(voltMatch || rpmBytes || coolantBytes || dtcBytes || loadBytes || atzResp.includes('ELM')),
    };
  } finally {
    try {
      reader.releaseLock();
    } catch {}
    try {
      writer.releaseLock();
    } catch {}
  }
}

async function inspectConnectedBleDevice(rawDevice: any, onDisconnected?: () => void): Promise<{
  entry: BluetoothDeviceEntry;
  telemetry: ObdPidTelemetry;
}> {
  if (onDisconnected && rawDevice.addEventListener) {
    rawDevice.addEventListener('gattserverdisconnected', onDisconnected, { once: true });
  }

  let server: any = rawDevice.gatt?.connected ? rawDevice.gatt : null;
  let gattRejected = false;
  if (!server && rawDevice.gatt) {
    try {
      server = await rawDevice.gatt.connect();
    } catch {
      gattRejected = true;
      server = null;
    }
  }

  let batteryLevel: number | null = null;
  let gapDeviceName: string | undefined;
  let manufacturer: string | undefined;
  let modelNumber: string | undefined;
  let firmwareRevision: string | undefined;
  const services: string[] = [];

  if (server) {
    // 1. Enumerate all primary GATT services when supported
    try {
      const primaryServices: any[] = await server.getPrimaryServices();
      for (const s of primaryServices) {
        if (s?.uuid) services.push(formatServiceLabel(String(s.uuid)));
      }
    } catch {
      // Fallback: probe standard services if full enumeration is restricted
    }

    // 1B. Read Generic Access Device Name (0x1800 -> 0x2A00) in case ad packet omitted name
    try {
      const accessService = await server.getPrimaryService('generic_access');
      gapDeviceName = await readCharacteristicText(accessService, 'gap.device_name');
    } catch {}

    // 2. Read Battery Service (0x180F)
    try {
      const batteryService = await server.getPrimaryService('battery_service');
      const label = formatServiceLabel('battery_service');
      if (!services.includes(label)) services.push(label);
      const batteryChar = await batteryService.getCharacteristic('battery_level');
      const value: DataView = await batteryChar.readValue();
      batteryLevel = value.getUint8(0);
    } catch {}

    // 3. Read Device Information (0x180A)
    try {
      const infoService = await server.getPrimaryService('device_information');
      const label = formatServiceLabel('device_information');
      if (!services.includes(label)) services.push(label);
      manufacturer = await readCharacteristicText(infoService, 'manufacturer_name_string');
      modelNumber = await readCharacteristicText(infoService, 'model_number_string');
      firmwareRevision = await readCharacteristicText(infoService, 'firmware_revision_string');
    } catch {}
  }

  const telemetry = server ? await queryElm327OverBleGatt(server) : { ...EMPTY_TELEMETRY };
  const hasObdService = services.some((s) =>
    s.includes('OBD') || s.includes('UART') || s.includes('FFF0') || s.includes('FFE0')
  );
  const compatible = telemetry.hasLiveObdStream || hasObdService;
  const displayName =
    rawDevice.name ||
    gapDeviceName ||
    modelNumber ||
    `Unknown Bluetooth Device (${String(rawDevice.id || '').slice(0, 8)})`;
  const compatibilityNote = compatible
    ? 'Compatible OBD-II BLE adapter'
    : gattRejected
    ? 'Not compatible — device does not support OBD-II GATT connections'
    : 'Not compatible — no OBD-II / ELM327 diagnostic service found';

  if (!compatible && server?.connected) {
    try {
      server.disconnect();
    } catch {}
  }

  const entry: BluetoothDeviceEntry = {
    id: rawDevice.id || `ble-${Date.now()}`,
    name: displayName,
    transport: 'ble-gatt',
    connected: compatible && !!server?.connected,
    compatible,
    compatibilityNote,
    protocol: telemetry.protocolLabel || (hasObdService ? 'BLE OBD-II GATT' : 'Generic Bluetooth LE'),
    manufacturer,
    modelNumber,
    firmwareRevision,
    batteryLevel,
    services,
    rawDevice,
    gattServer: compatible ? server : undefined,
  };

  return { entry, telemetry };
}

export interface ScanBluetoothOptions {
  includeUnnamed?: boolean;
  nameFilter?: string;
}

/**
 * Prompts the browser Bluetooth LE picker (`navigator.bluetooth.requestDevice`).
 * Shows all nearby BLE devices by default (like Phone Bluetooth Settings) unless `includeUnnamed === false`
 * or `nameFilter` is provided, and detects whether the selected device is a compatible OBD-II adapter.
 */
export async function scanAndPairBluetoothDevice(
  onDisconnected?: () => void,
  options?: ScanBluetoothOptions
): Promise<ObdPairResult> {
  if (Platform.OS !== 'web') {
    const hasPerm = await requestMobileBluetoothPermissions();
    if (!hasPerm) {
      return {
        status: 'permission_denied',
        message: 'Bluetooth permissions are required in Android/iOS Settings to scan nearby OBD-II adapters.',
      };
    }

    return {
      status: 'unsupported',
      message:
        'Bluetooth permissions granted. Live BLE scanning inside native Android/iOS requires a Development Client build with a native BLE driver, or open this app in Chrome/Edge on Desktop/Android to use Web Bluetooth.',
    };
  }

  if (!isWebBluetoothSupported()) {
    return {
      status: 'unsupported',
      message: 'Web Bluetooth is not supported in this browser. Open in Chrome or Edge on localhost or HTTPS.',
    };
  }

  const avail = await checkBluetoothAvailability();
  if (!avail.available) {
    return {
      status: 'unsupported',
      message: avail.reason || 'Bluetooth adapter is unavailable or turned off on this device.',
    };
  }

  try {
    const bt = (navigator as any).bluetooth;
    const customFilter = options?.nameFilter?.trim();
    const showAll = options?.includeUnnamed !== false && !customFilter;
    const requestOptions = customFilter
      ? {
          filters: [{ namePrefix: customFilter }],
          optionalServices: KNOWN_OBD_SERVICE_UUIDS,
        }
      : showAll
      ? {
          acceptAllDevices: true,
          optionalServices: KNOWN_OBD_SERVICE_UUIDS,
        }
      : {
          filters: NAMED_AND_OBD_FILTERS,
          optionalServices: KNOWN_OBD_SERVICE_UUIDS,
        };

    let rawDevice: any;
    try {
      rawDevice = await bt.requestDevice(requestOptions);
    } catch (filterErr: any) {
      if (!customFilter && !showAll && filterErr?.name === 'TypeError') {
        rawDevice = await bt.requestDevice({
          filters: OBD_SERVICE_AND_PREFIX_FILTERS,
          optionalServices: KNOWN_OBD_SERVICE_UUIDS,
        });
      } else {
        throw filterErr;
      }
    }

    if (!rawDevice) {
      return { status: 'cancelled', message: 'No Bluetooth device selected.' };
    }

    const { entry, telemetry } = await inspectConnectedBleDevice(rawDevice, onDisconnected);
    if (!entry.compatible) {
      return {
        status: 'incompatible',
        device: entry,
        telemetry,
        message: `"${entry.name}" is not a compatible OBD-II diagnostic device (no ELM327 / OBD BLE GATT service found).`,
      };
    }

    const serviceInfo = entry.services.length > 0
      ? `${entry.services.length} GATT service(s) discovered`
      : 'OBD-II GATT ready';

    return {
      status: 'connected',
      device: entry,
      telemetry,
      message: `Connected to ${entry.name} · ${serviceInfo}.`,
    };
  } catch (err: any) {
    if (err?.name === 'NotFoundError' || err?.name === 'AbortError') {
      return {
        status: 'cancelled',
        message: 'Bluetooth scan closed without selecting a device.',
      };
    }
    return {
      status: 'error',
      message: err?.message || 'Unable to connect to the selected Bluetooth GATT device.',
    };
  }
}

/**
 * Re-connects an already-permitted device from the device list (`getDevices` or `getPorts`).
 */
export async function connectKnownBluetoothDevice(
  device: BluetoothDeviceEntry,
  onDisconnected?: () => void
): Promise<ObdPairResult> {
  if (device.transport === 'bt-serial') {
    if (!device.serialPort) {
      return { status: 'error', message: 'Serial port handle is no longer available.' };
    }
    try {
      const telemetry = await queryElm327OverSerialPort(device.serialPort);
      const compatible = telemetry.hasLiveObdStream;
      if (!compatible) {
        try {
          await device.serialPort.close();
        } catch {}
      }
      const updated: BluetoothDeviceEntry = {
        ...device,
        connected: compatible,
        compatible,
        compatibilityNote: compatible
          ? 'Compatible ELM327 Serial adapter'
          : 'Not compatible — no ELM327 OBD-II response received on this port',
        protocol: telemetry.protocolLabel || 'Serial SPP / ELM327',
      };
      if (!compatible) {
        return {
          status: 'incompatible',
          device: updated,
          telemetry,
          message: `"${updated.name}" is not a compatible OBD-II device (no ELM327 vehicle response detected).`,
        };
      }
      return {
        status: 'connected',
        device: updated,
        telemetry,
        message: `Connected to ${updated.name}.`,
      };
    } catch (err: any) {
      return {
        status: 'error',
        message: err?.message || 'Unable to open Bluetooth Serial COM port.',
      };
    }
  }

  if (!device.rawDevice) {
    return { status: 'error', message: 'Bluetooth device handle is unavailable. Please scan again.' };
  }

  try {
    const { entry, telemetry } = await inspectConnectedBleDevice(device.rawDevice, onDisconnected);
    if (!entry.compatible) {
      return {
        status: 'incompatible',
        device: entry,
        telemetry,
        message: `"${entry.name}" is not a compatible OBD-II diagnostic device.`,
      };
    }
    return {
      status: 'connected',
      device: entry,
      telemetry,
      message: `Connected to ${entry.name}.`,
    };
  } catch (err: any) {
    return {
      status: 'error',
      message: err?.message || `Failed to connect to ${device.name}. Ensure the device is awake and nearby.`,
    };
  }
}

/**
 * Prompts Web Serial API (`navigator.serial.requestPort`) for Classic Bluetooth SPP
 * COM ports (ELM327 v1.5/USB/Bluetooth SPP adapters paired in Windows/macOS Bluetooth settings).
 */
export async function pairSerialObdDevice(): Promise<ObdPairResult> {
  if (Platform.OS !== 'web' || !isWebSerialSupported()) {
    return {
      status: 'unsupported',
      message: 'Web Serial API requires desktop Chrome or Edge for Bluetooth SPP / USB COM ports.',
    };
  }

  try {
    const serial = (navigator as any).serial;
    const port = await serial.requestPort();
    if (!port) {
      return { status: 'cancelled', message: 'No serial COM port selected.' };
    }

    const info = typeof port.getInfo === 'function' ? port.getInfo() : {};
    const vid = info.usbVendorId ? `VID:${info.usbVendorId.toString(16).toUpperCase()}` : null;
    const pid = info.usbProductId ? `PID:${info.usbProductId.toString(16).toUpperCase()}` : null;
    const labelParts = [vid, pid].filter(Boolean).join(' ');

    const telemetry = await queryElm327OverSerialPort(port);
    const compatible = telemetry.hasLiveObdStream;
    if (!compatible) {
      try {
        await port.close();
      } catch {}
    }

    const entry: BluetoothDeviceEntry = {
      id: `serial-${Date.now()}`,
      name: labelParts ? `Serial Device (${labelParts})` : 'Bluetooth SPP / Serial Port',
      transport: 'bt-serial',
      connected: compatible,
      compatible,
      compatibilityNote: compatible
        ? 'Compatible ELM327 Serial SPP adapter'
        : 'Not compatible — no ELM327 AT/OBD response detected on port',
      protocol: telemetry.protocolLabel || 'Serial SPP / ELM327',
      batteryLevel: null,
      services: ['ELM327 AT Serial'],
      serialPort: port,
    };

    if (!compatible) {
      return {
        status: 'incompatible',
        device: entry,
        telemetry,
        message: `"${entry.name}" is not a compatible OBD-II device (no ELM327 response detected).`,
      };
    }

    return {
      status: 'connected',
      device: entry,
      telemetry,
      message: `Connected to ${entry.name} with live ELM327 OBD-II stream.`,
    };
  } catch (err: any) {
    if (err?.name === 'NotFoundError' || err?.name === 'AbortError') {
      return { status: 'cancelled', message: 'Serial port selection cancelled.' };
    }
    return {
      status: 'error',
      message: err?.message || 'Unable to open Bluetooth Serial COM port.',
    };
  }
}

export async function refreshLiveBluetoothTelemetry(
  device: BluetoothDeviceEntry | null
): Promise<{ device: BluetoothDeviceEntry | null; telemetry: ObdPidTelemetry }> {
  if (!device) {
    return { device: null, telemetry: { ...EMPTY_TELEMETRY } };
  }

  if (device.transport === 'bt-serial' && device.serialPort) {
    const telemetry = await queryElm327OverSerialPort(device.serialPort);
    return { device, telemetry };
  }

  if (device.rawDevice && device.gattServer?.connected) {
    const { entry, telemetry } = await inspectConnectedBleDevice(device.rawDevice);
    return { device: entry, telemetry };
  }

  return { device, telemetry: { ...EMPTY_TELEMETRY } };
}

export async function disconnectBluetoothObd(device: BluetoothDeviceEntry | null): Promise<void> {
  try {
    if (device?.gattServer?.connected) {
      device.gattServer.disconnect();
    }
  } catch {}

  try {
    if (device?.serialPort && (device.serialPort.readable || device.serialPort.writable)) {
      await device.serialPort.close();
    }
  } catch {}
}
