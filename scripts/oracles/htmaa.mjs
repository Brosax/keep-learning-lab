/** Independently derived values for the MAS.863 teaching experiments. */
export default function verify({metrics, logged, eq, close, deep, mark}) {
  mark('01');
  eq(metrics('01').columnPitch, 68, '80 mm with two 6 mm edge distances leaves a 68 mm pitch');
  eq(metrics('01', 2, 112).columnPitch, 100, 'the far hole follows the right edge');
  eq(metrics('01', 2, 112).rowPitch, 32, 'width keeps the vertical pitch fixed');

  mark('02');
  const fit = metrics('02');
  close(fit.actualSlot, 3.2, 1e-10, 'two half cuts enlarge the slot');
  close(fit.actualTab, 3.1, 1e-10, 'two half cuts shrink the tab');
  eq(fit.clearance, 0.1, 'nominal interference becomes clearance');
  eq(metrics('02', 2, 0.1).clearance, -0.1, 'a smaller kerf leaves interference');

  mark('03');
  const edges = logged('03', 'rawPresses');
  deep(edges.rawPresses, [2, 4, 6], 'three falling edges before debouncing');
  deep(edges.confirmedPresses, [8], 'three consecutive low levels confirm only one press');

  mark('08');
  const changes = logged('08', 'hysteresisChanges');
  eq(changes.simpleChanges, 6, 'a single threshold records three on and three off events');
  eq(changes.hysteresisChanges, 2, 'hysteresis switches on at 508 and off at 492');
  deep(changes.hysteresis, [false, false, false, false, false, true, true, true, true, false, false], 'between the thresholds the previous state persists');

  mark('09');
  eq(metrics('09', 2, 0).average, 0, 'always off');
  eq(metrics('09', 2, 50).average, 4, 'half the period at 8 mA');
  eq(metrics('09', 2, 100).average, 8, 'always on');
  eq(metrics('09', 2, 65).onMs, 6.5, '65 percent of a 10 ms period');

  mark('12');
  const {events} = logged('12', 'events');
  deep(events.map(event => event.seq), [2, 2, 2], 'an out-of-order message does not overwrite sequence 2');
  deep(events.map(event => event.accepted), [true, false, false], 'only the initial sample is accepted');
  deep(events.map(event => event.ageMs), [0, 600, 1400], 'age starts at the accepted sample');
  deep(events.map(event => event.state), ['新鲜', '新鲜', '已过期'], 'the UI marks stale data');

  mark('13');
  deep(metrics('13'), {total: 145, margin: 15}, '50 mA + 20 mA + 75 mA reserves 15 mA');
  eq(metrics('13', 2, 90).margin, 0, 'the exact limit');
  eq(metrics('13', 2, 95).margin, -5, 'over budget by 5 mA');
}
