/**
 * npm run seed
 * Fills an EMPTY database with a starter component catalog, two projects and two
 * complete soccer-robot guides so you can see every feature working.
 * Run with --force to wipe guides/projects/components/requests first (admins are kept).
 */
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { Component } from './models/Component.js';
import { Project } from './models/Project.js';
import { Guide } from './models/Guide.js';
import { ContentRequest } from './models/ContentRequest.js';
import { slugify } from './utils/helpers.js';
import { requestSignature } from './utils/match.js';
import { DEFAULT_PINS } from './data/defaultPins.js';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const code = (lang, src) => `<pre><code class="language-${lang}">${esc(src.trim())}</code></pre>`;

const COMPONENTS = [
  ['Arduino UNO R3', 'microcontroller', 'ATmega328P board, 5 V logic, 6 PWM pins. The classic beginner board.', ['uno', 'arduino uno']],
  ['Arduino Nano', 'microcontroller', 'Same chip as the UNO in a breadboard-friendly size.', ['nano']],
  ['ESP32 DevKit V1', 'microcontroller', 'Dual-core 3.3 V board with built-in Wi-Fi and Bluetooth Classic/BLE.', ['esp32', 'esp-wroom-32']],
  ['L298N Motor Driver', 'motor-driver', 'Dual H-bridge, up to 2 A per channel. Cheap and tough, but drops about 2 V.', ['l298', 'l298n']],
  ['TB6612FNG Motor Driver', 'motor-driver', 'Small, efficient dual MOSFET driver, 1.2 A per channel, works with 3.3 V logic.', ['tb6612']],
  ['L293D Motor Shield', 'motor-driver', 'Plug-on shield for the UNO that drives up to 4 DC motors.', ['l293d', 'adafruit motor shield']],
  ['BO Gear Motor (TT, 3–6 V)', 'motor', 'Yellow plastic gear motor that comes with most 2WD/4WD chassis kits.', ['bo motor', 'tt motor']],
  ['N20 Metal Gear Motor (6 V, 300 RPM)', 'motor', 'Tiny metal-gear motor with strong torque for compact robots.', ['n20']],
  ['HC-05 Bluetooth Module', 'wireless', 'Bluetooth Classic serial module. Pairs with Android phones.', ['hc05', 'hc-06', 'bluetooth']],
  ['nRF24L01 2.4 GHz Radio', 'wireless', 'Low-cost radio pair for a custom handheld remote.', ['nrf24', 'nrf']],
  ['PS2 Wireless Controller', 'controller', 'Game controller with a 2.4 GHz receiver; very responsive for soccer matches.', ['ps2']],
  ['2 × 18650 Li-ion Pack (7.4 V)', 'power', 'Two 18650 cells in series with a holder and switch.', ['18650', '2s']],
  ['7.4 V 2S LiPo Battery', 'power', 'Light, high-current pack. Needs a LiPo balance charger.', ['lipo']],
  ['2WD Acrylic Robot Chassis', 'chassis', 'Two-wheel chassis with caster, motor mounts and screws.', ['2wd chassis']],
  ['IR Line Sensor Array (5-channel)', 'sensor', 'Five reflective IR sensors for line following.', ['tcrt5000', 'line sensor']],
];

async function main() {
  await connectDB();
  const force = process.argv.includes('--force');
  if (force) {
    await Promise.all([Guide.deleteMany({}), Project.deleteMany({}), Component.deleteMany({}), ContentRequest.deleteMany({})]);
    console.log('Cleared existing content.');
  } else if (await Guide.exists({})) {
    console.log('Database already has guides — nothing seeded. Use `npm run seed -- --force` to reset.');
    return;
  }

  const comps = {};
  for (const [name, category, description, aliases] of COMPONENTS) {
    const doc = await Component.findOneAndUpdate(
      { slug: slugify(name) },
      { name, slug: slugify(name), category, description, aliases, pins: DEFAULT_PINS[slugify(name)] || [] },
      { upsert: true, returnDocument: 'after' },
    );
    comps[aliases[0]] = doc;
  }

  const soccer = await Project.create({
    title: 'Soccer Robot',
    slug: 'soccer-robot',
    summary: 'A fast, remote-controlled robot that pushes and kicks a ball. Great first build for robotics competitions.',
    difficulty: 'beginner',
    featured: true,
    order: 1,
    slots: [
      { key: 'microcontroller', label: 'Microcontroller', category: 'microcontroller', help: 'The brain that runs your code.' },
      { key: 'motor-driver', label: 'Motor driver', category: 'motor-driver', help: 'Lets the small board power big motors.' },
      { key: 'motors', label: 'Motors', category: 'motor' },
      { key: 'control', label: 'Wireless control', category: 'wireless', help: 'How you drive it from your phone or remote.' },
      { key: 'power', label: 'Battery', category: 'power' },
    ],
  });

  const lineFollower = await Project.create({
    title: 'Line Follower Robot',
    slug: 'line-follower-robot',
    summary: 'A robot that tracks a black line on its own using IR sensors and PID control.',
    difficulty: 'intermediate',
    order: 2,
    slots: [
      { key: 'microcontroller', label: 'Microcontroller', category: 'microcontroller' },
      { key: 'motor-driver', label: 'Motor driver', category: 'motor-driver' },
      { key: 'motors', label: 'Motors', category: 'motor' },
      { key: 'sensor', label: 'Line sensor', category: 'sensor' },
    ],
  });

  // ---------------- Guide 1: UNO + L298N + HC-05 ----------------
  // A diagram node keeps its own copy of the part's pins (ids p0, p1, …).
  const node = (id, comp, x, y, label) => ({
    id, componentId: String(comp._id), label: label || comp.name, x, y,
    pins: comp.pins.map((p, i) => ({ id: `p${i}`, name: p.name, side: p.side })),
  });
  const pin = (n, name) => {
    const found = n.pins.find((p) => p.name === name);
    if (!found) throw new Error(`Seed diagram: no pin ${name} on ${n.label}`);
    return { node: n.id, pin: found.id };
  };
  const nUno = node('uno', comps.uno, -330, 0);
  const nDrv = node('l298n', comps.l298, 80, 60);
  const nBt = node('hc05', comps.hc05, -640, 80);
  const nMl = node('motorL', comps['bo motor'], 420, 20, 'Left motor');
  const nMr = node('motorR', comps['bo motor'], 420, 170, 'Right motor');
  const nBat = node('battery', comps['18650'], -300, 520, 'Battery 7.4 V');
  let w = 0;
  const wire = (a, b, color, label = '') => ({ id: `w${++w}`, from: a, to: b, color, label });
  const unoDiagram = {
    title: 'Full wiring',
    nodes: [nUno, nDrv, nBt, nMl, nMr, nBat],
    wires: [
      wire(pin(nBat, '+'), pin(nDrv, '+12V'), 'red', 'via switch'),
      wire(pin(nBat, '−'), pin(nDrv, 'GND'), 'black'),
      wire(pin(nDrv, 'GND'), pin(nUno, 'GND'), 'black'),
      wire(pin(nDrv, '+5V'), pin(nUno, '5V'), 'red'),
      wire(pin(nUno, 'D5~'), pin(nDrv, 'ENA'), 'yellow'),
      wire(pin(nUno, 'D7'), pin(nDrv, 'IN1'), 'green'),
      wire(pin(nUno, 'D8'), pin(nDrv, 'IN2'), 'blue'),
      wire(pin(nUno, 'D9~'), pin(nDrv, 'IN3'), 'purple'),
      wire(pin(nUno, 'D4'), pin(nDrv, 'IN4'), 'white'),
      wire(pin(nUno, 'D6~'), pin(nDrv, 'ENB'), 'orange'),
      wire(pin(nDrv, 'OUT1'), pin(nMl, 'M+'), 'red'),
      wire(pin(nDrv, 'OUT2'), pin(nMl, 'M−'), 'black'),
      wire(pin(nDrv, 'OUT3'), pin(nMr, 'M+'), 'red'),
      wire(pin(nDrv, 'OUT4'), pin(nMr, 'M−'), 'black'),
      wire(pin(nBt, 'VCC'), pin(nUno, '5V'), 'red'),
      wire(pin(nBt, 'GND'), pin(nUno, 'GND'), 'black'),
      wire(pin(nBt, 'TXD'), pin(nUno, 'D10~'), 'green'),
      wire(pin(nBt, 'RXD'), pin(nUno, 'D11~'), 'yellow', '1k/2k divider'),
    ],
  };

  await Guide.create({
    diagrams: [unoDiagram],
    title: 'Bluetooth Soccer Robot with Arduino UNO and L298N',
    slug: 'soccer-robot-arduino-uno-l298n-hc05',
    project: soccer._id,
    status: 'published',
    featured: true,
    difficulty: 'beginner',
    estimatedTime: '3–4 hours',
    costEstimate: 'Low',
    excerpt: 'Build a phone-controlled soccer robot from an Arduino UNO, an L298N driver, two BO motors and an HC-05 Bluetooth module.',
    tags: ['soccer', 'bluetooth', 'arduino', 'beginner', 'rc car'],
    tools: ['Small screwdriver', 'Jumper wires (male–female)', 'Two resistors: 1 kΩ and 2 kΩ', 'USB-B cable', 'Android phone'],
    author: { name: 'Servolab Team' },
    seo: { metaTitle: 'Arduino UNO Soccer Robot (L298N + HC-05) – Step-by-step', metaDescription: 'Wiring, code and fixes for a Bluetooth soccer robot built with Arduino UNO, L298N and HC-05.' },
    components: [
      { component: comps.uno._id, quantity: 1 },
      { component: comps.l298._id, quantity: 1 },
      { component: comps['bo motor']._id, quantity: 2, note: 'Usually included with the chassis' },
      { component: comps.hc05._id, quantity: 1 },
      { component: comps['18650']._id, quantity: 1 },
      { component: comps['2wd chassis']._id, quantity: 1 },
    ],
    intro: `<p>In this build you will make a two-wheel soccer robot you drive from an Android phone over Bluetooth. It uses parts that are cheap and easy to find, so it is a good first robot for school competitions.</p>
<p>The UNO reads single-letter commands from the HC-05 module (<code>F</code>, <code>B</code>, <code>L</code>, <code>R</code>, <code>S</code>) and tells the L298N which way to spin each motor.</p>`,
    steps: [
      {
        title: 'Check your parts and plan the layout',
        content: `<p>Lay every part on the table and check it against the component list. Place the battery pack low and in the middle of the chassis — a low centre of gravity stops the robot tipping when it hits the ball.</p>
<ul><li>L298N near the motors, so motor wires stay short.</li><li>Arduino UNO on top, with the USB port reachable from the back.</li><li>HC-05 at the front, away from the motors (they create electrical noise).</li></ul>`,
      },
      {
        title: 'Assemble the chassis and motors',
        content: `<p>Screw both BO motors to the chassis brackets with the shafts pointing outwards, then push the wheels on. Fit the caster wheel at the back.</p>
<p>Solder or twist two wires onto each motor. Keep the colours consistent (for example red on the left tab of both motors) — it makes fixing direction problems much easier later.</p>`,
      },
      {
        title: 'Wire the L298N to the motors and battery',
        content: `<table><thead><tr><th>L298N pin</th><th>Connect to</th></tr></thead><tbody>
<tr><td>OUT1 / OUT2</td><td>Left motor</td></tr><tr><td>OUT3 / OUT4</td><td>Right motor</td></tr>
<tr><td>+12V</td><td>Battery + (through the switch)</td></tr><tr><td>GND</td><td>Battery − <strong>and</strong> Arduino GND</td></tr>
<tr><td>+5V</td><td>Arduino 5V (only while the 5V jumper is fitted)</td></tr></tbody></table>
<p>With a 7.4 V pack, leave the <strong>5V-EN jumper</strong> on: the L298N's regulator then powers the Arduino. If you ever use more than 12 V, remove the jumper and power the Arduino separately.</p>
<p>Now the control pins. Remove the ENA and ENB jumpers so the Arduino can control speed:</p>
<table><thead><tr><th>L298N</th><th>Arduino UNO</th></tr></thead><tbody>
<tr><td>ENA</td><td>D5 (PWM)</td></tr><tr><td>IN1</td><td>D7</td></tr><tr><td>IN2</td><td>D8</td></tr>
<tr><td>ENB</td><td>D6 (PWM)</td></tr><tr><td>IN3</td><td>D9</td></tr><tr><td>IN4</td><td>D4</td></tr></tbody></table>`,
      },
      {
        title: 'Connect the HC-05 Bluetooth module',
        content: `<p>The HC-05 runs on 5 V but its RX pin expects 3.3 V signals, so put a simple voltage divider on that one wire.</p>
<table><thead><tr><th>HC-05</th><th>Arduino UNO</th></tr></thead><tbody>
<tr><td>VCC</td><td>5V</td></tr><tr><td>GND</td><td>GND</td></tr><tr><td>TXD</td><td>D10</td></tr>
<tr><td>RXD</td><td>D11 through 1 kΩ, with 2 kΩ from RXD to GND</td></tr></tbody></table>
<p>We use pins 10 and 11 with <code>SoftwareSerial</code> instead of pins 0 and 1, so you can upload code without unplugging the module.</p>`,
      },
      {
        title: 'Upload the code',
        content: `<p>Open the Arduino IDE, select <strong>Arduino UNO</strong> and the right port, paste this sketch and click Upload.</p>
${code('cpp', `
#include <SoftwareSerial.h>

SoftwareSerial bt(10, 11);           // RX, TX (Arduino side)

// L298N pins
const int ENA = 5, IN1 = 7, IN2 = 8; // left motor
const int ENB = 6, IN3 = 9, IN4 = 4; // right motor

int speed = 200;                     // 0-255
unsigned long lastCommand = 0;
const unsigned long FAILSAFE_MS = 600;

// s: -255 (full reverse) .. 255 (full forward)
void setMotor(int en, int a, int b, int s) {
  digitalWrite(a, s > 0);
  digitalWrite(b, s < 0);
  analogWrite(en, abs(s));
}

void drive(int left, int right) {
  setMotor(ENA, IN1, IN2, left);
  setMotor(ENB, IN3, IN4, right);
}

void setup() {
  int pins[] = {ENA, IN1, IN2, ENB, IN3, IN4};
  for (int p : pins) pinMode(p, OUTPUT);
  bt.begin(9600);                    // HC-05 default baud rate
  drive(0, 0);
}

void loop() {
  if (bt.available()) {
    char c = bt.read();
    lastCommand = millis();
    switch (c) {
      case 'F': drive(speed, speed); break;          // forward
      case 'B': drive(-speed, -speed); break;        // back
      case 'L': drive(-speed, speed); break;         // spin left
      case 'R': drive(speed, -speed); break;         // spin right
      case 'G': drive(speed / 3, speed); break;      // forward-left
      case 'I': drive(speed, speed / 3); break;      // forward-right
      case 'H': drive(-speed / 3, -speed); break;    // back-left
      case 'J': drive(-speed, -speed / 3); break;    // back-right
      case 'S': drive(0, 0); break;                  // stop
      case 'q': speed = 255; break;                  // full speed
      default:
        if (c >= '0' && c <= '9') speed = map(c - '0', 0, 9, 90, 255);
    }
  }
  // Stop if the phone goes out of range or the app disconnects
  if (millis() - lastCommand > FAILSAFE_MS) drive(0, 0);
}
`)}
<p>The letters match the free <em>Arduino Bluetooth RC Car</em> style apps on the Play Store, which keep sending the command while you hold a button.</p>`,
      },
      {
        title: 'Pair your phone and drive',
        content: `<ol><li>Switch the robot on. The HC-05 LED blinks quickly when it is waiting for a connection.</li>
<li>On your phone open Bluetooth settings and pair with <strong>HC-05</strong>. The PIN is <code>1234</code> (sometimes <code>0000</code>).</li>
<li>Open the RC car app, tap connect, pick HC-05. The LED now blinks slowly twice every few seconds.</li>
<li>Press forward. If a wheel spins backwards, see the FAQ below.</li></ol>`,
      },
      {
        title: 'Add a pusher and tune for matches',
        content: `<p>Cut a U-shaped scoop from 3 mm acrylic or stiff plastic and mount it at the front, about 5 mm above the floor. The U-shape traps the ball so you can turn while dribbling.</p>
<p>Try speeds 6–8 for dribbling and <code>q</code> (full speed) for shots. Keep a spare charged battery — soccer matches drain packs quickly.</p>`,
      },
    ],
    faqs: [
      { question: 'One wheel spins the wrong way. How do I fix it?', answer: '<p>Swap the two wires of that motor on the L298N output (for example OUT1 ↔ OUT2). You do not need to change the code.</p>' },
      { question: 'The Arduino resets or the HC-05 disconnects when the motors start.', answer: '<p>The battery voltage is dipping when the motors draw current. Charge the cells, make sure all GNDs are connected together, and add a 470 µF capacitor across the L298N +12V and GND terminals. Weak or old 18650 cells are the most common cause.</p>' },
      { question: 'My phone can\'t find or pair with the HC-05.', answer: '<p>Check the module LED is blinking quickly (not off). Try PIN <code>1234</code> and then <code>0000</code>. iPhones can\'t connect to the HC-05 because it uses Bluetooth Classic — use an Android phone, or an HM-10 BLE module with a different app.</p>' },
      { question: 'The robot is slow even at full speed.', answer: '<p>The L298N loses about 2 V inside the chip, so a 7.4 V pack gives the motors only around 5 V. Make sure the batteries are fully charged, or switch to a TB6612FNG driver which loses much less.</p>' },
      { question: 'The robot stops every half second while I hold a button.', answer: '<p>Your app sends the command once instead of repeatedly. Increase <code>FAILSAFE_MS</code> to 3000, or remove the failsafe line if your app always sends <code>S</code> when you release the button.</p>' },
      { question: 'Upload fails with "avrdude: stk500_recv(): programmer is not responding".', answer: '<p>Check that the correct board and port are selected. If you wired the HC-05 to pins 0 and 1 instead of 10 and 11, unplug it while uploading.</p>' },
    ],
  });

  // ---------------- Guide 2: ESP32 + TB6612FNG ----------------
  await Guide.create({
    title: 'Compact Soccer Robot with ESP32 and TB6612FNG',
    slug: 'soccer-robot-esp32-tb6612fng-n20',
    project: soccer._id,
    status: 'published',
    difficulty: 'intermediate',
    estimatedTime: '3 hours',
    costEstimate: 'Medium',
    excerpt: 'A smaller, faster soccer robot using the ESP32\'s built-in Bluetooth, a TB6612FNG driver and N20 metal-gear motors. No separate Bluetooth module needed.',
    tags: ['soccer', 'esp32', 'bluetooth', 'compact'],
    tools: ['Soldering iron', 'Jumper wires', 'USB micro-B cable', 'Android phone'],
    author: { name: 'Servolab Team' },
    components: [
      { component: comps.esp32._id, quantity: 1, note: 'Must be the original ESP32 (not C3/S3) for Bluetooth Classic' },
      { component: comps.tb6612._id, quantity: 1 },
      { component: comps.n20._id, quantity: 2 },
      { component: comps.lipo._id, quantity: 1 },
    ],
    intro: '<p>This version swaps the UNO and HC-05 for a single ESP32 board, and the bulky L298N for a tiny TB6612FNG. The result is lighter and quicker — ideal when your competition has a size limit.</p>',
    steps: [
      { title: 'Prepare the ESP32 in the Arduino IDE', content: '<p>In <strong>Boards Manager</strong> install <em>esp32 by Espressif Systems</em>, then select <strong>ESP32 Dev Module</strong>. Upload the Blink example once to confirm the board and USB driver work.</p>' },
      {
        title: 'Wire the TB6612FNG',
        content: `<table><thead><tr><th>TB6612FNG</th><th>Connect to</th></tr></thead><tbody>
<tr><td>VM</td><td>Battery + (7.4 V)</td></tr><tr><td>VCC</td><td>ESP32 3V3</td></tr><tr><td>GND</td><td>Battery − and ESP32 GND</td></tr>
<tr><td>PWMA / AIN1 / AIN2</td><td>GPIO 25 / 26 / 27</td></tr><tr><td>PWMB / BIN1 / BIN2</td><td>GPIO 14 / 12 / 13</td></tr>
<tr><td>STBY</td><td>GPIO 33</td></tr><tr><td>A01, A02 / B01, B02</td><td>Left motor / right motor</td></tr></tbody></table>
<p>Power the ESP32 from the battery through a small 5 V buck converter into its <strong>VIN</strong> pin — never put 7.4 V straight into the board.</p>`,
      },
      {
        title: 'Upload the code',
        content: code('cpp', `
#include "BluetoothSerial.h"
BluetoothSerial bt;

const int PWMA = 25, AIN1 = 26, AIN2 = 27;
const int PWMB = 14, BIN1 = 12, BIN2 = 13;
const int STBY = 33;
int speed = 220;
unsigned long lastCommand = 0;

void setMotor(int pwm, int a, int b, int s) {
  digitalWrite(a, s > 0);
  digitalWrite(b, s < 0);
  analogWrite(pwm, abs(s));
}
void drive(int l, int r) { setMotor(PWMA, AIN1, AIN2, l); setMotor(PWMB, BIN1, BIN2, r); }

void setup() {
  int pins[] = {PWMA, AIN1, AIN2, PWMB, BIN1, BIN2, STBY};
  for (int p : pins) pinMode(p, OUTPUT);
  digitalWrite(STBY, HIGH);       // wake the driver
  bt.begin("Servolab-Striker");   // name shown on your phone
}

void loop() {
  if (bt.available()) {
    char c = bt.read();
    lastCommand = millis();
    if (c == 'F') drive(speed, speed);
    else if (c == 'B') drive(-speed, -speed);
    else if (c == 'L') drive(-speed, speed);
    else if (c == 'R') drive(speed, -speed);
    else if (c == 'S') drive(0, 0);
    else if (c >= '0' && c <= '9') speed = map(c - '0', 0, 9, 90, 255);
  }
  if (millis() - lastCommand > 600) drive(0, 0);
}
`),
      },
      { title: 'Pair and test', content: '<p>Pair your Android phone with <strong>Servolab-Striker</strong> (no PIN), connect from the RC car app and drive. Start on the floor, not on a table — N20 motors are quick.</p>' },
      { title: 'Fit the bumper', content: '<p>Because this robot is small, a curved 3D-printed or acrylic bumper the width of the chassis works better than a deep scoop. Keep it 3–4 mm above the floor.</p>' },
    ],
    faqs: [
      { question: '"BluetoothSerial.h: No such file" or Bluetooth is not enabled.', answer: '<p>Only the original ESP32 supports Bluetooth Classic. ESP32-S3, C3 and S2 boards don\'t — use an ESP32 DevKit V1 / WROOM-32 board, or switch the code to BLE.</p>' },
      { question: 'Motors do nothing but the phone is connected.', answer: '<p>Check that STBY is connected to GPIO 33 and set HIGH, and that VM has battery voltage. The TB6612FNG stays asleep while STBY is low.</p>' },
      { question: 'The ESP32 won\'t upload ("Failed to connect… Wrong boot mode").', answer: '<p>Hold the <strong>BOOT</strong> button when "Connecting…" appears, then release it. Also disconnect anything on GPIO 12 during upload if it keeps failing — that pin affects boot voltage on some boards.</p>' },
    ],
  });

  // A sample request so the admin "Requests" page has something to show
  const reqData = { project: soccer._id, components: [comps.nano._id, comps.l293d._id, comps.nrf24._id], otherComponents: '' };
  await ContentRequest.create({
    ...reqData,
    signature: requestSignature(reqData),
    votes: 3,
    requesters: [
      { name: 'Ayaan', email: 'ayaan@example.com', message: 'Our school kit has Nano and nRF24 only.' },
      { name: 'Mia', email: 'mia@example.com' },
      { name: 'Rahul', email: 'rahul@example.com' },
    ],
  });

  console.log(`Seeded ${COMPONENTS.length} components, 2 projects (${soccer.title}, ${lineFollower.title}), 2 guides, 1 request.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
