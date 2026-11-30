/**
 * Pin layouts for the starter components, keyed by component slug.
 * Used by `npm run seed` and `npm run add-default-pins` (which only fills
 * components that have no pins yet, so your own edits are never overwritten).
 */
const L = (...names) => names.map((name) => ({ name, side: 'left' }));
const R = (...names) => names.map((name) => ({ name, side: 'right' }));
const range = (prefix, from, to, suffixes = {}) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${from + i}${suffixes[from + i] || ''}`);

const UNO_DIGITAL = range('D', 0, 13, { 0: ' RX', 1: ' TX', 3: '~', 5: '~', 6: '~', 9: '~', 10: '~', 11: '~' });

export const DEFAULT_PINS = {
  'arduino-uno-r3': [...L('VIN', '5V', '3.3V', 'GND', ...range('A', 0, 5)), ...R(...UNO_DIGITAL)],
  'arduino-nano': [...L('VIN', '5V', '3.3V', 'GND', ...range('A', 0, 7)), ...R(...UNO_DIGITAL)],
  'esp32-devkit-v1': [
    ...L('3V3', 'GND', 'D15', 'D2', 'D4', 'RX2', 'TX2', 'D5', 'D18', 'D19', 'D21', 'RX0', 'TX0', 'D22', 'D23'),
    ...R('VIN', 'GND', 'D13', 'D12', 'D14', 'D27', 'D26', 'D25', 'D33', 'D32', 'D35', 'D34', 'VN', 'VP', 'EN'),
  ],
  'l298n-motor-driver': [...L('ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB', '+12V', 'GND', '+5V'), ...R('OUT1', 'OUT2', 'OUT3', 'OUT4')],
  'tb6612fng-motor-driver': [
    ...L('VCC', 'GND', 'PWMA', 'AIN1', 'AIN2', 'STBY', 'BIN1', 'BIN2', 'PWMB'),
    ...R('VM', 'A01', 'A02', 'B01', 'B02', 'GND (motor)'),
  ],
  'l293d-motor-shield': [...L('EXT_PWR +', 'EXT_PWR −', 'SERVO1 (D10)', 'SERVO2 (D9)'), ...R('M1 A', 'M1 B', 'M2 A', 'M2 B', 'M3 A', 'M3 B', 'M4 A', 'M4 B')],
  'bo-gear-motor-tt-3-6-v': L('M+', 'M−'),
  'n20-metal-gear-motor-6-v-300-rpm': L('M+', 'M−'),
  'hc-05-bluetooth-module': R('EN', 'VCC', 'GND', 'TXD', 'RXD', 'STATE'),
  'nrf24l01-24-ghz-radio': L('GND', 'VCC (3.3V)', 'CE', 'CSN', 'SCK', 'MOSI', 'MISO', 'IRQ'),
  'ps2-wireless-controller': L('DAT', 'CMD', 'VCC (3.3V)', 'GND', 'ATT', 'CLK'),
  '2-18650-li-ion-pack-74-v': R('+', '−'),
  '74-v-2s-lipo-battery': R('+', '−'),
  'ir-line-sensor-array-5-channel': L('VCC', 'GND', 'S1', 'S2', 'S3', 'S4', 'S5'),
};
