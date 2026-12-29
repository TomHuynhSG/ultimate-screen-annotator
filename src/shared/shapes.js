// The library of shapes, and where a shape goes on the page. No DOM in here, so it can be unit-tested.
// Each is an SVG path with only M L H V C Q Z, in capitals, about 100 high. `body` is the
// closed outline, which can be filled; `lines` are strokes on or around it.
import { search, searchable } from './search.js';

const n = (v) => Math.round(v * 100) / 100;
const oval = (x, y, rx, ry = rx) => {
  const kx = rx * 0.5523, ky = ry * 0.5523;
  return `M${n(x + rx)} ${y}C${n(x + rx)} ${n(y + ky)} ${n(x + kx)} ${n(y + ry)} ${x} ${n(y + ry)}C${n(x - kx)} ${n(y + ry)} ${n(x - rx)} ${n(y + ky)} ${n(x - rx)} ${y}`
    + `C${n(x - rx)} ${n(y - ky)} ${n(x - kx)} ${n(y - ry)} ${x} ${n(y - ry)}C${n(x + kx)} ${n(y - ry)} ${n(x + rx)} ${n(y - ky)} ${n(x + rx)} ${y}Z`;
};
const box = (x, y, w, h) => `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
const round = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const poly = (...p) => `M${p.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;

/** Points on a circle, or with `inner` a star; stretched to fill the box. */
function star(count, inner = null) {
  const points = Array.from({ length: inner === null ? count : count * 2 }, (_, i, all = inner === null ? count : count * 2) => {
    const angle = (i / all) * Math.PI * 2 - Math.PI / 2, r = inner !== null && i % 2 ? inner : 1;
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  });
  const fit = (i) => { const v = points.map((p) => p[i]), low = Math.min(...v), high = Math.max(...v); return (x) => ((x - low) / (high - low)) * 100; };
  const x = fit(0), y = fit(1);
  return poly(...points.map((p) => [x(p[0]), y(p[1])]));
}
const gear = () => {
  const at = (deg, r) => [50 + Math.cos(deg * (Math.PI / 180)) * r, 50 + Math.sin(deg * (Math.PI / 180)) * r];
  return poly(...Array.from({ length: 8 }, (_, i) => [at(i * 45 - 15, 38), at(i * 45 - 9, 50), at(i * 45 + 9, 50), at(i * 45 + 15, 38)]).flat());
};
const ARROW = [[0, 28], [58, 28], [58, 0], [100, 50], [58, 100], [58, 72], [0, 72]];
const arrow = (map) => poly(...ARROW.map(map));
const CLOUD = 'M25 90C8 90 0 78 0 66C0 54 8 45 20 43C20 22 35 8 55 8C74 8 88 20 91 38C106 38 120 48 120 64C120 80 108 90 94 90Z';
const CAN = 'M0 14C0 -4.600 80 -4.600 80 14V86C80 104.600 0 104.600 0 86Z', CAN_LID = 'M0 14C0 32.600 80 32.600 80 14';
const METER = { body: oval(70, 50, 40), lead: 'M0 50H30M110 50H140' };
const LED = 'M72 14L86 0M78 0H86V8M88 24L102 10M94 10H102V18';
const AND = 'M30 0H65C95 0 112 22 112 50C112 78 95 100 65 100H30Z', OR = 'M25 0H50C80 0 100 20 115 50C100 80 80 100 50 100H25C42 70 42 30 25 0Z';
const GATE_IN = 'M0 25H30M0 75H30', OR_IN = 'M0 25H34M0 75H34';
const HATCH = 'M10 80L0 92M30 80L20 92M50 80L40 92M70 80L60 92M90 80L80 92';

// [id, name, keywords, { body, lines }]
const GROUPS = [
  ['Popular', [
    ['heart', 'Heart', 'love like favourite favorite valentine', { body: 'M50 92C20 68 0 50 0 27C0 11 12 0 27 0C37 0 46 6 50 15C54 6 63 0 73 0C88 0 100 11 100 27C100 50 80 68 50 92Z' }],
    ['star', 'Star', 'favourite favorite rating five', { body: star(5, 0.4) }],
    ['roundRect', 'Rounded rectangle', 'box button card corners', { body: round(0, 0, 140, 100, 18) }],
    ['speech', 'Speech bubble', 'callout chat comment talk message say', { body: 'M14 0H116Q130 0 130 14V62Q130 76 116 76H58L30 100V76H14Q0 76 0 62V14Q0 0 14 0Z' }],
    ['speechOval', 'Round speech bubble', 'callout chat comment talk oval', { body: 'M34 77C13 70 0 56 0 40C0 18 29 0 65 0C101 0 130 18 130 40C130 62 101 80 65 80C61 80 57 80 53 79L24 100Z' }],
    ['thought', 'Thought bubble', 'think idea dream cloud callout', { body: `${CLOUD}${oval(28, 101, 8, 6)}${oval(12, 115, 5, 4)}` }],
    ['cloud', 'Cloud', 'weather internet network aws azure sky', { body: CLOUD }],
    ['check', 'Check mark', 'tick yes done ok correct right', { body: 'M0 44L14 30L36 52L86 0L100 14L36 80Z' }],
    ['cross', 'Cross mark', 'x no wrong delete close', { body: 'M16 0L50 34L84 0L100 16L66 50L100 84L84 100L50 66L16 100L0 84L34 50L0 16Z' }],
    ['plus', 'Plus', 'add cross medical health swiss', { body: 'M34 0H66V34H100V66H66V100H34V66H0V34H34Z' }],
    ['lightning', 'Lightning bolt', 'flash power energy electricity fast', { body: 'M42 0L0 56H30L20 100L70 38H38L56 0Z' }],
    ['burst', 'Burst', 'explosion bang new sale seal badge', { body: star(12, 0.72) }],
    ['smiley', 'Smiley', 'face happy smile', { body: oval(50, 50, 50), lines: `${oval(33, 38, 4)}${oval(67, 38, 4)}M26 60C34 80 66 80 74 60` }],
    ['sun', 'Sun', 'weather day bright light', { body: oval(50, 50, 24), lines: 'M50 0V14M50 86V100M0 50H14M86 50H100M15 15L25 25M75 75L85 85M85 15L75 25M25 75L15 85' }],
    ['moon', 'Moon', 'crescent night dark', { body: 'M60 0C30 4 24 28 24 48C24 74 48 92 80 86C70 96 60 100 48 100C20 100 0 78 0 50C0 22 24 0 60 0Z' }],
    ['drop', 'Drop', 'water liquid blood oil rain', { body: 'M35 0C52 26 70 46 70 65C70 85 54 100 35 100C16 100 0 85 0 65C0 46 18 26 35 0Z' }],
    ['shield', 'Shield', 'security protect safe defence', { body: 'M42 0C54 10 68 14 84 14V48C84 74 66 92 42 100C18 92 0 74 0 48V14C16 14 30 10 42 0Z' }],
    ['flag', 'Flag', 'banner goal milestone', { body: 'M6 4C30 -6 50 16 80 4V52C50 64 30 42 6 52Z', lines: 'M6 0V100' }],
    ['bookmark', 'Bookmark', 'ribbon save label', { body: 'M0 0H64V100L32 74L0 100Z' }],
    ['pin', 'Map pin', 'location place marker gps', { body: 'M36 100C14 68 0 54 0 35C0 15 16 0 36 0C56 0 72 15 72 35C72 54 58 68 36 100Z', lines: oval(36, 35, 13) }],
  ]],
  ['Basic shapes', [
    ['square', 'Square', 'box rectangle', { body: box(0, 0, 100, 100) }],
    ['circle', 'Circle', 'round ellipse oval', { body: oval(50, 50, 50) }],
    ['diamond', 'Diamond', 'rhombus kite', { body: 'M50 0L100 50L50 100L0 50Z' }],
    ['rightTriangle', 'Right triangle', 'angle corner', { body: 'M0 0V100H100Z' }],
    ['parallelogram', 'Parallelogram', 'slanted skew', { body: 'M34 0H140L106 100H0Z' }],
    ['trapezoid', 'Trapezoid', 'trapezium', { body: 'M32 0H108L140 100H0Z' }],
    ['pentagon', 'Pentagon', 'five sides polygon', { body: star(5) }],
    ['hexagon', 'Hexagon', 'six sides polygon benzene honeycomb', { body: 'M29 0H87L116 50L87 100H29L0 50Z' }],
    ['heptagon', 'Heptagon', 'seven sides polygon', { body: star(7) }],
    ['octagon', 'Octagon', 'eight sides polygon stop', { body: 'M29 0H71L100 29V71L71 100H29L0 71V29Z' }],
    ['star4', 'Four-pointed star', 'sparkle ai shine', { body: 'M50 0C54 34 66 46 100 50C66 54 54 66 50 100C46 66 34 54 0 50C34 46 46 34 50 0Z' }],
    ['star6', 'Six-pointed star', 'hexagram david', { body: star(6, 0.577) }],
    ['halfCircle', 'Half circle', 'semicircle dome', { body: 'M0 50C0 22.390 22.390 0 50 0C77.610 0 100 22.390 100 50Z' }],
    ['pie', 'Pie', 'chart slice sector pacman', { body: 'M50 50V0C22.390 0 0 22.390 0 50C0 77.610 22.390 100 50 100C77.610 100 100 77.610 100 50Z' }],
    ['ring', 'Ring', 'donut doughnut circle', { body: oval(50, 50, 50), lines: oval(50, 50, 27) }],
    ['cube', 'Cube', '3d box solid', { body: 'M0 26L26 0H100V74L74 100H0Z', lines: 'M0 26H74V100M74 26L100 0' }],
    ['cylinder', 'Cylinder', '3d can tube solid', { body: CAN, lines: CAN_LID }],
    ['cone', 'Cone', '3d solid', { body: 'M43 0L86 86C86 104 0 104 0 86Z', lines: 'M0 86C0 72 86 72 86 86' }],
    ['pyramid', 'Pyramid', '3d solid tetrahedron', { body: 'M50 0L100 76L62 100L0 80Z', lines: 'M50 0L62 100' }],
    ['sphere', 'Sphere', '3d ball globe solid', { body: oval(50, 50, 50), lines: 'M0 50C0 68 100 68 100 50' }],
  ]],
  ['Block arrows', [
    ['arrowRight', 'Arrow right', 'block next forward', { body: arrow(([x, y]) => [x * 1.2, y]) }],
    ['arrowLeft', 'Arrow left', 'block back previous', { body: arrow(([x, y]) => [120 - x * 1.2, y]) }],
    ['arrowUp', 'Arrow up', 'block increase', { body: arrow(([x, y]) => [y, 120 - x * 1.2]) }],
    ['arrowDown', 'Arrow down', 'block decrease', { body: arrow(([x, y]) => [y, x * 1.2]) }],
    ['arrowBoth', 'Arrow left and right', 'block double two way horizontal', { body: 'M0 45L40 0V25H110V0L150 45L110 90V65H40V90Z' }],
    ['arrowUpDown', 'Arrow up and down', 'block double two way vertical', { body: 'M45 0L90 40H65V110H90L45 150L0 110H25V40H0Z' }],
    ['arrowFour', 'Arrow in four directions', 'block move cross all', { body: 'M50 0L70 22H58V42H78V30L100 50L78 70V58H58V78H70L50 100L30 78H42V58H22V70L0 50L22 30V42H42V22H30Z' }],
    ['chevron', 'Chevron', 'process step next arrow', { body: 'M0 0H76L110 50L76 100H0L34 50Z' }],
    ['processArrow', 'Process arrow', 'step pentagon tag homeplate', { body: 'M0 0H104L140 50L104 100H0Z' }],
    ['arrowBent', 'Bent arrow', 'turn corner', { body: 'M0 100V52C0 32 14 20 32 20H62V0L100 34L62 68V48H36C30 48 28 51 28 56V100Z' }],
    ['arrowUTurn', 'U-turn arrow', 'return back undo', { body: 'M0 100V38C0 16 16 0 39 0C62 0 78 16 78 38V52H100L65 88L30 52H52V38C52 30 47 25 39 25C31 25 26 30 26 38V100Z' }],
    ['arrowLoop', 'Circular arrow', 'refresh repeat cycle loop reload', { lines: 'M92 34C84 14 68 4 50 4C24 4 4 24 4 50C4 76 24 96 50 96C72 96 90 82 95 62M96 4V36H64' }],
  ]],
  ['Flowchart', [
    ['process', 'Process', 'flowchart step rectangle action', { body: box(0, 0, 150, 100) }],
    ['decision', 'Decision', 'flowchart diamond if condition question branch', { body: 'M75 0L150 50L75 100L0 50Z' }],
    ['terminator', 'Start or end', 'flowchart terminator pill stop capsule', { body: round(0, 0, 160, 70, 35) }],
    ['dataIO', 'Data', 'flowchart input output parallelogram io', { body: 'M30 0H150L120 100H0Z' }],
    ['document', 'Document', 'flowchart paper report page', { body: 'M0 0H140V84C105 66 88 76 70 86C48 98 24 104 0 88Z' }],
    ['documents', 'Several documents', 'flowchart multiple papers', { body: 'M20 0H150V74H140V84H130V96C100 80 82 88 66 96C44 108 22 112 0 100V20H10V10H20Z', lines: 'M0 20H130V84M10 10H140V74' }],
    ['subprocess', 'Predefined process', 'flowchart subroutine function', { body: box(0, 0, 150, 100), lines: 'M18 0V100M132 0V100' }],
    ['database', 'Database', 'flowchart storage cylinder sql disk data', { body: CAN, lines: `${CAN_LID}M0 32C0 50.600 80 50.600 80 32` }],
    ['storedData', 'Stored data', 'flowchart storage', { body: 'M20 0H140C122 20 122 80 140 100H20C-6.600 80 -6.600 20 20 0Z' }],
    ['internalStorage', 'Internal storage', 'flowchart memory', { body: box(0, 0, 120, 100), lines: 'M20 0V100M0 20H120' }],
    ['manualInput', 'Manual input', 'flowchart keyboard', { body: 'M0 30L140 0V100H0Z' }],
    ['manualOperation', 'Manual operation', 'flowchart trapezoid funnel', { body: 'M0 0H140L112 100H28Z' }],
    ['preparation', 'Preparation', 'flowchart hexagon setup', { body: 'M28 0H122L150 50L122 100H28L0 50Z' }],
    ['delay', 'Delay', 'flowchart wait', { body: 'M0 0H80C107.600 0 130 22.400 130 50C130 77.600 107.600 100 80 100H0Z' }],
    ['display', 'Display', 'flowchart screen output', { body: 'M30 0H120C160 20 160 80 120 100H30L0 50Z' }],
    ['offPage', 'Off-page connector', 'flowchart link', { body: 'M0 0H100V64L50 100L0 64Z' }],
    ['junction', 'Summing junction', 'flowchart sum circle x', { body: oval(50, 50, 50), lines: 'M14.600 14.600L85.400 85.400M85.400 14.600L14.600 85.400' }],
    ['orJunction', 'Or', 'flowchart circle plus junction', { body: oval(50, 50, 50), lines: 'M50 0V100M0 50H100' }],
    ['merge', 'Merge', 'flowchart triangle down', { body: 'M0 0H100L50 86Z' }],
    ['swimlane', 'Swimlanes', 'flowchart lanes pool bpmn', { body: box(0, 0, 160, 110), lines: 'M24 0V110M0 55H160' }],
    ['braceLeft', 'Left brace', 'curly bracket group', { lines: 'M30 0C10 0 18 24 16 36C15 45 8 50 0 50C8 50 15 55 16 64C18 76 10 100 30 100' }],
    ['braceRight', 'Right brace', 'curly bracket group', { lines: 'M0 0C20 0 12 24 14 36C15 45 22 50 30 50C22 50 15 55 14 64C12 76 20 100 0 100' }],
  ]],
  ['Software and networks', [
    ['actor', 'Actor', 'uml person user stick figure', { lines: `${oval(30, 14, 14)}M30 28V66M0 42H60M30 66L4 100M30 66L56 100` }],
    ['user', 'User', 'person account profile people', { body: `${oval(45, 24, 24)}M0 100C0 70 20 56 45 56C70 56 90 70 90 100Z` }],
    ['useCase', 'Use case', 'uml ellipse oval', { body: oval(75, 42, 75, 42) }],
    ['classBox', 'Class', 'uml table entity object', { body: box(0, 0, 120, 110), lines: 'M0 28H120M0 66H120' }],
    ['component', 'Component', 'uml module', { body: 'M16 0H130V100H16V80H0V60H16V40H0V20H16Z', lines: 'M16 20H32V40H16M16 60H32V80H16' }],
    ['packageBox', 'Package', 'uml folder module namespace', { body: 'M0 0H56V20H130V100H0Z', lines: 'M0 20H56' }],
    ['note', 'Note', 'uml comment paper sticky', { body: 'M0 0H94L120 26V100H0Z', lines: 'M94 0V26H120' }],
    ['folder', 'Folder', 'directory files', { body: 'M8 0H44L56 14H116Q124 14 124 22V92Q124 100 116 100H8Q0 100 0 92V8Q0 0 8 0Z', lines: 'M0 32H124' }],
    ['file', 'File', 'document page paper', { body: 'M0 0H52L78 26V100H0Z', lines: 'M52 0V26H78M16 46H62M16 62H62M16 78H46' }],
    ['server', 'Server', 'rack computer host backend', { body: round(0, 0, 90, 100, 6), lines: `M0 33H90M0 67H90${oval(74, 17, 4)}${oval(74, 50, 4)}${oval(74, 84, 4)}M14 17H46M14 50H46M14 84H46` }],
    ['queue', 'Queue', 'message pipe cylinder kafka buffer', { body: 'M14 0H136C154.600 0 154.600 70 136 70H14C-4.600 70 -4.600 0 14 0Z', lines: 'M136 0C117.400 0 117.400 70 136 70' }],
    ['browser', 'Browser window', 'website web page app', { body: round(0, 0, 140, 100, 8), lines: `M0 22H140${oval(13, 11, 3)}${oval(25, 11, 3)}${oval(37, 11, 3)}` }],
    ['monitor', 'Monitor', 'screen computer desktop pc display', { body: round(0, 0, 130, 78, 6), lines: 'M65 78V98M36 100H94' }],
    ['laptop', 'Laptop', 'computer notebook pc', { body: 'M24 0H126Q132 0 132 6V76H150C150 86 146 92 138 92H12C4 92 0 86 0 76H18V6Q18 0 24 0Z', lines: 'M18 76H132' }],
    ['phone', 'Phone', 'mobile smartphone device', { body: round(0, 0, 54, 100, 9), lines: 'M0 14H54M0 82H54M22 91H32' }],
    ['globe', 'Globe', 'internet web world network www', { body: oval(50, 50, 50), lines: `${oval(50, 50, 22, 50)}M0 50H100M8 24H92M8 76H92` }],
    ['firewall', 'Firewall', 'brick wall security network', { body: box(0, 0, 120, 90), lines: 'M0 30H120M0 60H120M40 0V30M80 0V30M20 30V60M60 30V60M100 30V60M40 60V90M80 60V90' }],
    ['router', 'Router', 'network switch hub', { body: 'M0 22C0 -7.300 120 -7.300 120 22V58C120 87.300 0 87.300 0 58Z', lines: 'M0 22C0 51.300 120 51.300 120 22M38 14L82 30M82 14L38 30' }],
    ['lock', 'Lock', 'security padlock private password', { body: round(0, 42, 76, 58, 8), lines: 'M14 42V28C14 -9.300 62 -9.300 62 28V42M38 64V80' }],
    ['mail', 'Envelope', 'email letter message', { body: round(0, 0, 140, 94, 6), lines: 'M2 4L70 56L138 4' }],
    ['gear', 'Gear', 'settings cog wheel engine machine', { body: gear(), lines: oval(50, 50, 16) }],
  ]],
  ['Electronics', [
    ['resistor', 'Resistor', 'circuit electronic ohm zigzag', { lines: 'M0 20H30L37 0L52 40L67 0L82 40L97 0L112 40L120 20H150' }],
    ['resistorIEC', 'Resistor (box)', 'circuit electronic ohm iec europe', { body: box(35, 0, 80, 40), lines: 'M0 20H35M115 20H150' }],
    ['potentiometer', 'Potentiometer', 'circuit variable resistor', { body: box(35, 30, 80, 40), lines: 'M0 50H35M115 50H150M75 0V28M66 17L75 29L84 17' }],
    ['capacitor', 'Capacitor', 'circuit electronic farad condenser', { lines: 'M0 30H48M48 0V60M62 0V60M62 30H110' }],
    ['capacitorPolar', 'Polarised capacitor', 'circuit electrolytic polarized', { lines: 'M0 30H46M46 0V60M70 0C56 18 56 42 70 60M60 30H110M20 4V20M12 12H28' }],
    ['inductor', 'Inductor', 'circuit coil henry winding', { lines: 'M0 30H25C25 -10 50 -10 50 30C50 -10 75 -10 75 30C75 -10 100 -10 100 30C100 -10 125 -10 125 30H150' }],
    ['transformer', 'Transformer', 'circuit coil winding voltage', { lines: 'M0 5H20V15C46 15 46 35 20 35C46 35 46 55 20 55C46 55 46 75 20 75C46 75 46 95 20 95V105H0M100 5H80V15C54 15 54 35 80 35C54 35 54 55 80 55C54 55 54 75 80 75C54 75 54 95 80 95V105H100M46 5V105M54 5V105' }],
    ['diode', 'Diode', 'circuit semiconductor rectifier', { body: 'M42 0L88 30L42 60Z', lines: 'M0 30H42M88 30H130M88 0V60' }],
    ['zener', 'Zener diode', 'circuit semiconductor', { body: 'M42 0L88 30L42 60Z', lines: 'M0 30H42M88 30H130M78 0H88V60H98' }],
    ['led', 'LED', 'circuit light emitting diode', { body: 'M42 32L88 62L42 92Z', lines: `M0 62H42M88 62H130M88 32V92${LED}` }],
    ['npn', 'NPN transistor', 'circuit bjt semiconductor', { body: oval(56, 50, 42), lines: 'M0 50H42M42 26V74M42 40L72 18V0M42 60L72 82V100M56 78L71 81L66 67' }],
    ['pnp', 'PNP transistor', 'circuit bjt semiconductor', { body: oval(56, 50, 42), lines: 'M0 50H42M42 26V74M42 40L72 18V0M42 60L72 82V100M58 60L44 61L50 74' }],
    ['mosfet', 'MOSFET', 'circuit transistor fet nmos', { lines: 'M0 74H36M36 24V76M46 20V38M46 42V58M46 62V80M46 29H80V0M46 71H80V100M46 50H80V71M60 42L47 50L60 58' }],
    ['opamp', 'Op-amp', 'circuit operational amplifier comparator', { body: 'M22 0L108 50L22 100Z', lines: 'M0 28H22M0 72H22M108 50H130M30 28H42M30 72H42M36 66V78' }],
    ['cell', 'Cell', 'circuit battery dc power', { lines: 'M0 30H48M48 0V60M62 16V44M62 30H110' }],
    ['battery', 'Battery', 'circuit dc power cells', { lines: 'M0 30H40M40 0V60M54 16V44M54 30H60M66 30H76M76 0V60M90 16V44M90 30H130' }],
    ['ground', 'Ground', 'circuit earth gnd', { lines: 'M40 0V36M0 36H80M16 54H64M32 72H48' }],
    ['acSource', 'AC source', 'circuit voltage alternating generator sine', { body: METER.body, lines: `${METER.lead}M46 50C52 28 64 28 70 50C76 72 88 72 94 50` }],
    ['dcSource', 'DC voltage source', 'circuit power supply', { body: METER.body, lines: `${METER.lead}M42 50H58M50 42V58M82 50H98` }],
    ['currentSource', 'Current source', 'circuit power ampere', { body: METER.body, lines: `${METER.lead}M46 50H94M80 38L94 50L80 62` }],
    ['voltmeter', 'Voltmeter', 'circuit meter measure volt v', { body: METER.body, lines: `${METER.lead}M54 30L70 70L86 30` }],
    ['ammeter', 'Ammeter', 'circuit meter measure ampere a', { body: METER.body, lines: `${METER.lead}M54 70L70 30L86 70M60 56H80` }],
    ['motor', 'Motor', 'circuit machine engine m', { body: METER.body, lines: `${METER.lead}M54 68V32L70 54L86 32V68` }],
    ['lamp', 'Lamp', 'circuit bulb light', { body: METER.body, lines: `${METER.lead}M41.700 21.700L98.300 78.300M98.300 21.700L41.700 78.300` }],
    ['switchOpen', 'Switch', 'circuit open contact spst', { lines: `M0 38H32${oval(38, 38, 6)}${oval(92, 38, 6)}M98 38H130M43 34L88 4` }],
    ['pushButton', 'Push button', 'circuit switch momentary', { lines: `M0 50H32${oval(38, 50, 6)}${oval(92, 50, 6)}M98 50H130M32 30H98M65 30V4M50 4H80` }],
    ['fuse', 'Fuse', 'circuit protection', { body: box(35, 0, 80, 36), lines: 'M0 18H150' }],
    ['crystal', 'Crystal', 'circuit quartz oscillator', { body: box(48, 0, 24, 60), lines: 'M0 30H38M38 8V52M82 8V52M82 30H120' }],
    ['speaker', 'Speaker', 'circuit audio sound loudspeaker', { body: 'M0 30H28L70 0V100L28 70H0Z', lines: 'M28 30V70' }],
    ['antenna', 'Antenna', 'circuit radio wireless aerial', { lines: 'M40 0V100M0 0L40 44L80 0' }],
    ['chip', 'Chip', 'circuit ic integrated cpu processor', { body: round(18, 0, 74, 100, 5), lines: 'M0 20H18M0 40H18M0 60H18M0 80H18M92 20H110M92 40H110M92 60H110M92 80H110M46 0C46 14 64 14 64 0' }],
  ]],
  ['Logic gates', [
    ['andGate', 'AND gate', 'logic digital', { body: AND, lines: `${GATE_IN}M112 50H140` }],
    ['orGate', 'OR gate', 'logic digital', { body: OR, lines: `${OR_IN}M115 50H140` }],
    ['notGate', 'NOT gate', 'logic digital inverter', { body: `M26 0L92 40L26 80Z${oval(99, 40, 7)}`, lines: 'M0 40H26M106 40H130' }],
    ['nandGate', 'NAND gate', 'logic digital', { body: `${AND}${oval(119, 50, 7)}`, lines: `${GATE_IN}M126 50H150` }],
    ['norGate', 'NOR gate', 'logic digital', { body: `${OR}${oval(122, 50, 7)}`, lines: `${OR_IN}M129 50H150` }],
    ['xorGate', 'XOR gate', 'logic digital exclusive', { body: OR, lines: 'M12 0C29 30 29 70 12 100M0 25H22M0 75H22M115 50H140' }],
    ['xnorGate', 'XNOR gate', 'logic digital exclusive', { body: `${OR}${oval(122, 50, 7)}`, lines: 'M12 0C29 30 29 70 12 100M0 25H22M0 75H22M129 50H150' }],
    ['buffer', 'Buffer gate', 'logic digital', { body: 'M26 0L104 40L26 80Z', lines: 'M0 40H26M104 40H130' }],
    ['flipFlop', 'Flip-flop', 'logic digital latch register memory clock', { body: box(22, 0, 86, 100), lines: 'M0 24H22M0 76H22M108 24H130M108 76H130M22 66L36 76L22 86' }],
  ]],
  ['Engineering', [
    ['spring', 'Spring', 'mechanical elastic coil', { lines: 'M0 20H24L32 0L48 40L64 0L80 40L96 0L112 40L128 0L136 20H160' }],
    ['damper', 'Damper', 'mechanical dashpot shock absorber', { lines: 'M0 25H50M100 0H50V50H100M78 8V42M78 25H150' }],
    ['mass', 'Mass', 'mechanical block weight physics', { body: box(10, 0, 90, 80), lines: `M0 80H110${HATCH}` }],
    ['pinSupport', 'Pin support', 'mechanical beam structure statics hinge', { body: 'M50 14L86 80H14Z', lines: `${oval(50, 7, 7)}M0 80H100${HATCH}` }],
    ['rollerSupport', 'Roller support', 'mechanical beam structure statics', { body: 'M50 0L82 60H18Z', lines: `${oval(32, 72, 11)}${oval(68, 72, 11)}M0 84H100M14 84L4 98M38 84L28 98M62 84L52 98M86 84L76 98` }],
    ['fixedSupport', 'Fixed support', 'mechanical beam structure statics wall clamp', { lines: 'M20 0V100M20 50H110M20 6L0 22M20 28L0 44M20 50L0 66M20 72L0 88' }],
    ['iBeam', 'I-beam', 'mechanical steel structure section profile', { body: 'M0 0H80V16H49V84H80V100H0V84H31V16H0Z' }],
    ['pulley', 'Pulley', 'mechanical wheel rope', { body: oval(40, 40, 36), lines: `${oval(40, 40, 6)}M4 40V110M76 40V110` }],
    ['valve', 'Valve', 'piping process p&id pid', { body: 'M25 0L105 60V0L25 60Z', lines: 'M0 30H25M105 30H130' }],
    ['controlValve', 'Control valve', 'piping process p&id pid actuator', { body: 'M25 40L105 100V40L25 100ZM43 24C43 -8 87 -8 87 24Z', lines: 'M0 70H25M105 70H130M65 24V70' }],
    ['pump', 'Pump', 'piping process p&id pid centrifugal', { body: oval(50, 50, 40), lines: 'M50 10H120M50 50H0M22 78L8 100H92L78 78' }],
    ['tank', 'Tank', 'piping process vessel storage p&id', { body: 'M0 16C0 -5.300 76 -5.300 76 16V84C76 105.300 0 105.300 0 84Z', lines: 'M0 16H76M0 84H76' }],
    ['heatExchanger', 'Heat exchanger', 'piping process p&id cooler heater', { body: oval(60, 50, 42), lines: 'M0 50H36L50 26L70 74L84 50H120' }],
    ['dimension', 'Dimension', 'measure length width size arrow', { lines: 'M0 0V40M160 0V40M2 20H158M14 12L2 20L14 28M146 12L158 20L146 28' }],
    ['centerMark', 'Centre mark', 'target crosshair center aim', { lines: `${oval(50, 50, 32)}M50 0V100M0 50H100` }],
    ['axes', 'Axes', 'graph chart x y coordinates plot maths', { lines: 'M8 0V92H100M0 12L8 0L16 12M88 84L100 92L88 100' }],
    ['axes3d', '3D axes', 'graph x y z coordinates maths', { lines: 'M40 0V62H100M40 62L4 98M32 12L40 0L48 12M88 54L100 62L88 70M6 84L4 98L18 96' }],
    ['angle', 'Angle', 'degree geometry maths', { lines: 'M96 0L0 80H120M44 80C44 66 40 56 35 51' }],
    ['sine', 'Sine wave', 'signal ac curve maths', { lines: 'M0 35C26 -12 54 -12 80 35C106 82 134 82 160 35' }],
    ['squareWave', 'Square wave', 'signal clock pulse digital', { lines: 'M0 60H20V0H60V60H100V0H140V60H160' }],
    ['gauge', 'Gauge', 'pressure meter instrument dial speed', { body: oval(50, 50, 50), lines: `M50 56L74 28${oval(50, 56, 5)}M14 56H24M76 56H86M50 14V24` }],
  ]],
];

const STEPS = 10; // straight pieces per curve: plenty to tell what is being pointed at

/** The strokes of a path, as lists of points. */
function strokesOf(path) {
  const strokes = [];
  let at = [0, 0], now = null;
  const go = (x, y) => { at = [x, y]; now.push({ x, y }); };
  for (const [, command, rest] of path.matchAll(/([MLHVCQZ])([^MLHVCQZ]*)/g)) {
    const v = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
    if (command === 'M') { now = []; strokes.push(now); }
    if (command === 'M' || command === 'L') for (let i = 0; i < v.length; i += 2) go(v[i], v[i + 1]);
    if (command === 'H') go(v[0], at[1]);
    if (command === 'V') go(at[0], v[0]);
    if (command === 'Z') go(now[0].x, now[0].y);
    if (command === 'Q' || command === 'C') {
      const [p, q, r, s] = [at, [v[0], v[1]], [v[2], v[3]], [v[4], v[5]]];
      const mix = (t, i) => (command === 'Q' ? (1 - t) ** 2 * p[i] + 2 * t * (1 - t) * q[i] + t * t * r[i]
        : (1 - t) ** 3 * p[i] + 3 * t * (1 - t) ** 2 * q[i] + 3 * t * t * (1 - t) * r[i] + t ** 3 * s[i]);
      for (let i = 1; i <= STEPS; i++) go(mix(i / STEPS, 0), mix(i / STEPS, 1));
    }
  }
  return strokes;
}

/** A shape fills its own box { x, y, w, h } exactly, so handles are where its edges are. */
function shape([id, label, keywords, { body = '', lines = '' }], group) {
  const strokes = strokesOf(body + lines), all = strokes.flat(), xs = all.map((p) => p.x), ys = all.map((p) => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { id, body, lines, strokes, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, ...searchable(label, `${keywords} ${group}`) };
}

export const SHAPES = GROUPS.map(([name, list]) => ({ name, list: list.map((s) => shape(s, name)) }));
const ALL = SHAPES.flatMap((group) => group.list), BY_ID = new Map(ALL.map((s) => [s.id, s]));

export const DEFAULT_SHAPE = 'heart';
export const isShape = (id) => BY_ID.has(id);
export const shapeOf = (id) => BY_ID.get(id) ?? BY_ID.get(DEFAULT_SHAPE);
export const searchShapes = (query) => search(ALL, query);

/** Ways to fill a shape. Symbols made of lines only have nothing to fill. */
export const FILLS = [{ id: 'none', label: 'Outline' }, { id: 'tint', label: 'Light fill' }, { id: 'solid', label: 'Solid' }];

/** A small picture of a shape, as SVG. */
export function shapeIcon({ x, y, w, h, body, lines }) {
  const size = Math.max(w, h) * 1.12;
  return `<svg viewBox="${n(x + (w - size) / 2)} ${n(y + (h - size) / 2)} ${n(size)} ${n(size)}" fill="none" stroke="currentColor" stroke-width="${n(size / 18)}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${body}${lines}"/></svg>`;
}

// ------------------------------------------------------ on the page
// A drawing of type 'shape' has { shape, a, b, turn, fill }: `a` and `b` are opposite corners, `turn` counts quarter turns.

/** Width divided by height, as it was designed. */
export const ratioOf = ({ shape, turn = 0 }) => { const { w, h } = shapeOf(shape); return turn % 2 ? h / w : w / h; };

/** From the shape's own box to the page, as [a, b, c, d, e, f] of a transform. */
export function placed({ shape, a, b, turn = 0 }) {
  const { x, y, w, h } = shapeOf(shape), left = Math.min(a.x, b.x), top = Math.min(a.y, b.y), W = Math.abs(b.x - a.x), H = Math.abs(b.y - a.y);
  const [p, q, r, s, dx, dy] = [
    [W / w, 0, 0, H / h, 0, 0],
    [0, H / w, -W / h, 0, W, 0],
    [-W / w, 0, 0, -H / h, W, H],
    [0, -H / w, W / h, 0, 0, H],
  ][turn % 4];
  return [p, q, r, s, left + dx - p * x - r * y, top + dy - q * x - s * y];
}

/** A quarter turn around the middle: the new `turn` and corners. */
export function turned({ a, b, turn = 0 }) {
  const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, w = Math.abs(b.y - a.y) / 2, h = Math.abs(b.x - a.x) / 2;
  return { turn: (turn + 1) % 4, a: { x: x - w, y: y - h }, b: { x: x + w, y: y + h } };
}

/** The strokes of a shape as it is on the page. */
export function outlineOf(o) {
  const [a, b, c, d, e, f] = placed(o);
  return shapeOf(o.shape).strokes.map((points) => points.map(({ x, y }) => ({ x: a * x + c * y + e, y: b * x + d * y + f })));
}
