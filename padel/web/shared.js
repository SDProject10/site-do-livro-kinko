// Made by tools/luau2js.mjs from src/shared/*.luau. Do not edit here: change the Luau files and run the tool again.
import { L, V, add, sub, mul, div, neg, mod, fdiv, pow, len, get, put, truthy, str, keysOf, listy, same } from './luau.js';

export const Config = (() => {
  let Config_2 = [];
  Config_2.METERS_TO_STUDS = 3;
  Config_2.Court = { "halfWidth": 5, "halfLength": 10, "netCentre": 0.88, "netEnd": 0.92, "serviceLine": 6.95, "lineWidth": 0.05, "centreLineExtra": 0.2, "glassHeight": 3, "backHeight": 4, "sideSteps": [{ "length": 2, "glass": 3, "top": 4 }, { "length": 2, "glass": 2, "top": 3 }], "sideMeshHeight": 3, "wallThickness": 0.012, "gateFrom": 0.1, "gateWidth": 1.05, "gateHeight": 2, "outArea": 12 };
  Config_2.Ball = { "radius": 0.033, "mass": 0.0577, "inertia": 0.55, "drag": 0.55, "air": 1.2, "gravity": 9.81, "spinDecay": 0.12, "visualScale": 1.5 };
  Config_2.Surfaces = { "turf": { "bounce": 0.77, "slow": 0.007, "least": 0.5, "grip": 0.55 }, "floor": { "bounce": 0.74, "slow": 0.007, "least": 0.5, "grip": 0.6 }, "glass": { "bounce": 0.78, "slow": 0.007, "least": 0.52, "grip": 0.22 }, "mesh": { "bounce": 0.52, "slow": 0.006, "least": 0.3, "grip": 0.6 } };
  Config_2.Mesh = { "cell": 0.05, "tilt": 0.3, "spread": 0.16 };
  Config_2.Sim = { "step": div(1, 240), "assistedPace": 0.82, "advancedPace": 1 };
  Config_2.Player = { "speed": 5, "reach": 1.35, "reachHigh": 2.95, "overhead": 1.75, "overheadSide": 0.35, "idealSide": 0.75, "waist": 1, "swingLead": 0.16, "swingWindow": 0.2, "planAhead": 0.42, "chargeTime": 0.6 };
  return Config_2;
})();

export const Court = (() => {
  let C = Config.Court;
  let Court_2 = [];
  Court_2.netHeight = function (x) {
    return add(C.netCentre, mul((sub(C.netEnd, C.netCentre)), Math.min(1, div(Math.abs(x), C.halfWidth))));
  };
  Court_2.inside = function (x_2, z) {
    return ((Math.abs(x_2) <= C.halfWidth) && (Math.abs(z) <= C.halfLength));
  };
  function build() {
    let list = [];
    let W = C.halfWidth, L_ = C.halfLength, T = C.wallThickness;
    function back(name_, surface, e, y0, y1) {
      let z0 = mul(e, L_), z1 = mul(e, (add(L_, T)));
      list.push({ "name": name_, "surface": surface, "min": V(sub(neg(W), T), y0, Math.min(z0, z1)), "max": V(add(W, T), y1, Math.max(z0, z1)) });
    }
    function side(name__2, surface_2, s, e_2, from, to, y0_2, y1_2) {
      let x0 = mul(s, W), x1 = mul(s, (add(W, T))), z0_2 = mul(e_2, from), z1_2 = mul(e_2, to);
      list.push({ "name": name__2, "surface": surface_2, "min": V(Math.min(x0, x1), y0_2, Math.min(z0_2, z1_2)), "max": V(Math.max(x0, x1), y1_2, Math.max(z0_2, z1_2)) });
    }
    let g0 = C.gateFrom, g1 = add(C.gateFrom, C.gateWidth);
    for (let $t1 = [(-1), 1], $k1 = listy($t1) ? null : keysOf($t1), $n1 = ($k1 || $t1).length, $i1 = 0; $i1 < $n1; $i1++) { const _ = $k1 ? $k1[$i1] : $i1 + 1, e_3 = $k1 ? $t1[$k1[$i1]] : $t1[$i1];
      back("BackGlass", "glass", e_3, 0, C.glassHeight);
      back("BackMesh", "mesh", e_3, C.glassHeight, C.backHeight);
      for (let $t2 = [(-1), 1], $k2 = listy($t2) ? null : keysOf($t2), $n2 = ($k2 || $t2).length, $i2 = 0; $i2 < $n2; $i2++) { const __2 = $k2 ? $k2[$i2] : $i2 + 1, s_2 = $k2 ? $t2[$k2[$i2]] : $t2[$i2];
        let z_2 = L_;
        for (let $t3 = C.sideSteps, $k3 = listy($t3) ? null : keysOf($t3), $n3 = ($k3 || $t3).length, $i3 = 0; $i3 < $n3; $i3++) { const __3 = $k3 ? $k3[$i3] : $i3 + 1, step = $k3 ? $t3[$k3[$i3]] : $t3[$i3];
          side("SideGlass", "glass", s_2, e_3, sub(z_2, step.length), z_2, 0, step.glass);
          side("SideMeshHigh", "mesh", s_2, e_3, sub(z_2, step.length), z_2, step.glass, step.top);
          z_2 = sub(z_2, step.length);
        }
        side("SideMesh", "mesh", s_2, e_3, g1, z_2, 0, C.sideMeshHeight);
        side("GateTop", "mesh", s_2, e_3, g0, g1, C.gateHeight, C.sideMeshHeight);
        side("NetPost", "mesh", s_2, e_3, 0, g0, 0, C.sideMeshHeight);
      }
    }
    return list;
  }
  Court_2.panels = build();
  Court_2.lines = (function () {
    let h = div(C.lineWidth, 2), out = [];
    for (let $t4 = [(-1), 1], $k4 = listy($t4) ? null : keysOf($t4), $n4 = ($k4 || $t4).length, $i4 = 0; $i4 < $n4; $i4++) { const __4 = $k4 ? $k4[$i4] : $i4 + 1, e_4 = $k4 ? $t4[$k4[$i4]] : $t4[$i4];
      out.push([neg(C.halfWidth), sub(mul(e_4, C.serviceLine), h), C.halfWidth, add(mul(e_4, C.serviceLine), h)]);
      let a = 0, b = mul(e_4, (add(C.serviceLine, C.centreLineExtra)));
      out.push([neg(h), Math.min(a, b), h, Math.max(a, b)]);
    }
    return out;
  })();
  return Court_2;
})();

export const BallSim = (() => {
  let B = Config.Ball, C = Config.Court;
  let R = B.radius, G = B.gravity;
  let AREA = div(mul(mul(mul(mul(0.5, B.air), Math.PI), R), R), B.mass);
  let SKIN = 0.0001;
  let NET_HALF = 0.006;
  let UP = V(0, 1, 0);
  let BallSim_2 = [];
  BallSim_2.STEP = Config.Sim.step;
  BallSim_2.new = function (pos, vel, spin) {
    return { "pos": pos, "vel": (truthy(L.t = vel) ? L.t : L.zero), "spin": (truthy(L.t = spin) ? L.t : L.zero) };
  };
  BallSim_2.clone = function (b) {
    return { "pos": b.pos, "vel": b.vel, "spin": b.spin };
  };
  function accel(v, w) {
    let speed = L.vector_magnitude(v);
    if ((speed < 0.001)) {
      return V(0, neg(G), 0);
    }
    let a = add(mul(v, (mul(mul(neg(AREA), B.drag), speed))), V(0, neg(G), 0));
    let side = L.vector_cross(w, v);
    let m = L.vector_magnitude(side);
    if ((m > 0.001)) {
      let s = div(mul(R, (div(m, speed))), speed);
      a = add(a, mul(side, (div(mul(mul(mul(AREA, speed), speed), (div(s, (add(mul(2, s), 1))))), m))));
    }
    return a;
  }
  function advance(b_2, dt) {
    let a_2 = accel(b_2.vel, b_2.spin);
    let mid = add(b_2.vel, mul(a_2, (mul(dt, 0.5))));
    b_2.vel = add(b_2.vel, mul(accel(mid, b_2.spin), dt));
    b_2.spin = mul(b_2.spin, sub(1, mul(B.spinDecay, dt)));
    return mul(mid, dt);
  }
  BallSim_2.fly = function (b_3, dt_2) {
    b_3.pos = add(b_3.pos, advance(b_3, dt_2));
  };
  function sweep(p, d, lo, hi) {
    let enter = neg(Infinity), exit = Infinity, normal = UP;
    let P = [p.x, p.y, p.z], D = [d.x, d.y, d.z], A = [lo.x, lo.y, lo.z], Z = [hi.x, hi.y, hi.z];
    for (let i = 1, $e5 = 3; i <= $e5; i += 1) {
      if ((Math.abs(get(D, i)) < 1e-9)) {
        if (((get(P, i) <= get(A, i)) || (get(P, i) >= get(Z, i)))) {
          return [undefined, UP];
        }
      } else {
        let t0 = div((sub(get(A, i), get(P, i))), get(D, i)), t1 = div((sub(get(Z, i), get(P, i))), get(D, i));
        let sign = (-1);
        if ((t0 > t1)) {
          { const $r = [t1, t0, 1]; t0 = $r[0]; t1 = $r[1]; sign = $r[2]; }
        }
        if ((t0 > enter)) {
          enter = t0;
          normal = V(((i === 1) ? sign : 0), ((i === 2) ? sign : 0), ((i === 3) ? sign : 0));
        }
        exit = Math.min(exit, t1);
      }
    }
    if ((((enter > exit) || (enter > 1)) || (exit <= 0))) {
      return [undefined, UP];
    }
    if ((enter >= 0)) {
      return [enter, normal];
    }
    let best = Infinity;
    for (let i_2 = 1, $e6 = 3; i_2 <= $e6; i_2 += 1) {
      let a_3 = sub(get(P, i_2), get(A, i_2)), z = sub(get(Z, i_2), get(P, i_2));
      if ((a_3 < best)) {
        best = a_3;
        normal = V(((i_2 === 1) ? (-1) : 0), ((i_2 === 2) ? (-1) : 0), ((i_2 === 3) ? (-1) : 0));
      }
      if ((z < best)) {
        best = z;
        normal = V(((i_2 === 1) ? 1 : 0), ((i_2 === 2) ? 1 : 0), ((i_2 === 3) ? 1 : 0));
      }
    }
    if ((L.vector_dot(d, normal) >= 0)) {
      return [undefined, UP];
    }
    return [0, normal];
  }
  BallSim_2.sweep = sweep;
  function hash(a_4, b_4, c) {
    let h = L.bit32_bxor(mod((mul(a_4, 73856093)), 4294967296), mod((mul(b_4, 19349663)), 4294967296), mod((mul(c, 83492791)), 4294967296));
    h = L.bit32_bxor(h, L.bit32_rshift(h, 13));
    h = mod((mul(h, 1274126)), 4294967296);
    h = L.bit32_bxor(h, L.bit32_rshift(h, 16));
    return sub(div((mod(h, 65536)), 32768), 1);
  }
  function bounce(b_5, n, surface) {
    let spec = get(Config.Surfaces, surface);
    let vn = L.vector_dot(b_5.vel, n);
    if ((vn >= 0)) {
      return;
    }
    let rebound = Math.max(spec.least, sub(spec.bounce, mul(spec.slow, neg(vn)))), face = n;
    if ((surface === "mesh")) {
      let M = Config.Mesh;
      let x = fdiv(b_5.pos.x, M.cell), y = fdiv(b_5.pos.y, M.cell), z_2 = fdiv(b_5.pos.z, M.cell);
      let t1_2 = ((Math.abs(n.y) > 0.5) ? V(1, 0, 0) : UP);
      let t2 = L.vector_cross(n, t1_2);
      face = L.vector_normalize(add(add(n, mul(t1_2, (mul(hash(x, y, z_2), M.tilt)))), mul(t2, (mul(hash(y, z_2, add(x, 7)), M.tilt)))));
      rebound = add(rebound, mul(hash(z_2, add(x, 3), y), M.spread));
    } else if ((((surface === "glass") && (Math.abs(b_5.pos.x) > sub(sub(C.halfWidth, R), 0.03))) && (Math.abs(b_5.pos.z) > sub(sub(C.halfLength, R), 0.03)))) {
      rebound = mul(rebound, 0.8);
    }
    if (((vn > (-0.25)) && (surface !== "glass"))) {
      rebound = 0;
    }
    let into = L.vector_dot(b_5.vel, face);
    if ((into >= 0)) {
      face = n;
      into = vn;
    }
    let slip = sub(sub(b_5.vel, mul(face, into)), mul(L.vector_cross(b_5.spin, face), R));
    let need = mul(slip, (div(B.inertia, (add(1, B.inertia)))));
    let size = L.vector_magnitude(need), most = mul(mul(spec.grip, (add(1, rebound))), neg(into));
    if (((size > most) && (size > 0))) {
      need = mul(need, div(most, size));
    }
    b_5.vel = sub(b_5.vel, add(mul(face, (mul(into, (add(1, rebound))))), need));
    b_5.spin = add(b_5.spin, div(L.vector_cross(face, need), (mul(B.inertia, R))));
    let out = L.vector_dot(b_5.vel, n);
    if ((out < 0)) {
      b_5.vel = sub(b_5.vel, mul(n, out));
    }
  }
  BallSim_2.bounce = bounce;
  let PAD = V(R, R, R);
  let LO = [], HI = [];
  for (let $t7 = Court.panels, $k7 = listy($t7) ? null : keysOf($t7), $n7 = ($k7 || $t7).length, $i7 = 0; $i7 < $n7; $i7++) { const i_3 = $k7 ? $k7[$i7] : $i7 + 1, p_2 = $k7 ? $t7[$k7[$i7]] : $t7[$i7];
    put(LO, i_3, sub(p_2.min, PAD));
    put(HI, i_3, add(p_2.max, PAD));
  }
  BallSim_2.step = function (b_6, dt_3, contacts) {
    let move = advance(b_6, dt_3), left = 1;
    for (let _ = 1, $e8 = 8; _ <= $e8; _ += 1) {
      let t = 1, normal_2 = UP, surface_2 = "", name_ = "";
      let p_3 = b_6.pos, q = add(b_6.pos, move);
      if (((q.y < R) && (move.y < 0))) {
        t = L.math_clamp(div((sub(R, p_3.y)), move.y), 0, 1);
        surface_2 = (truthy(Court.inside(p_3.x, p_3.z)) ? "turf" : "floor");
        name_ = "Ground";
      }
      if ((((Math.min(p_3.z, q.z) < 0.05) && (Math.max(p_3.z, q.z) > (-0.05))) && (Math.min(p_3.y, q.y) < 1.1))) {
        let h_2 = Court.netHeight(p_3.x);
        let [s_2, n_2] = sweep(p_3, move, V(neg(C.halfWidth), (-1), sub(neg(NET_HALF), R)), V(C.halfWidth, add(h_2, R), add(NET_HALF, R)));
        if (truthy((truthy(L.t = s_2) ? (s_2 < t) : L.t))) {
          { const $r = [s_2, n_2, "net", "Net"]; t = $r[0]; normal_2 = $r[1]; surface_2 = $r[2]; name_ = $r[3]; }
        }
      }
      if (((Math.max(Math.abs(p_3.x), Math.abs(q.x)) > sub(C.halfWidth, 0.1)) || (Math.max(Math.abs(p_3.z), Math.abs(q.z)) > sub(C.halfLength, 0.1)))) {
        for (let $t9 = Court.panels, $k9 = listy($t9) ? null : keysOf($t9), $n9 = ($k9 || $t9).length, $i9 = 0; $i9 < $n9; $i9++) { const i_4 = $k9 ? $k9[$i9] : $i9 + 1, panel = $k9 ? $t9[$k9[$i9]] : $t9[$i9];
          let [s_3, n_3] = sweep(p_3, move, get(LO, i_4), get(HI, i_4));
          if (truthy((truthy(L.t = s_3) ? (s_3 < t) : L.t))) {
            { const $r = [s_3, n_3, panel.surface, panel.name]; t = $r[0]; normal_2 = $r[1]; surface_2 = $r[2]; name_ = $r[3]; }
          }
        }
      }
      if ((surface_2 === "")) {
        b_6.pos = q;
        return;
      }
      if ((name_ === "Ground")) {
        normal_2 = UP;
      }
      b_6.pos = add(add(p_3, mul(move, t)), mul(normal_2, SKIN));
      let speed_2 = neg(L.vector_dot(b_6.vel, normal_2));
      if ((surface_2 === "net")) {
        let h_3 = Court.netHeight(b_6.pos.x);
        if (((normal_2.y > 0.5) || (((normal_2.z !== 0) && (b_6.pos.y > sub(h_3, 0.015)))))) {
          b_6.pos = V(b_6.pos.x, add(add(h_3, R), SKIN), b_6.pos.z);
          b_6.vel = V(mul(b_6.vel.x, 0.7), add(mul(Math.abs(b_6.vel.y), 0.35), 0.9), mul(b_6.vel.z, 0.6));
          surface_2 = "tape";
        } else {
          let out_2 = sub(b_6.vel, mul(normal_2, L.vector_dot(b_6.vel, normal_2)));
          b_6.vel = add(mul(out_2, 0.25), mul(normal_2, (mul(speed_2, 0.1))));
        }
        b_6.spin = mul(b_6.spin, 0.3);
      } else {
        bounce(b_6, normal_2, surface_2);
      }
      if (truthy((truthy(L.t = contacts) ? (speed_2 > 0.25) : L.t))) {
        contacts.push({ "surface": surface_2, "name": name_, "pos": b_6.pos, "normal": normal_2, "speed": speed_2 });
      }
      left = mul(left, sub(1, t));
      if ((left <= 0.000001)) {
        return;
      }
      move = mul(b_6.vel, (mul(dt_3, left)));
    }
  };
  BallSim_2.predict = function (b_7, seconds, visit, dt_4) {
    let copy = BallSim_2.clone(b_7), step = (truthy(L.t = dt_4) ? L.t : BallSim_2.STEP), t_2 = 0;
    while ((t_2 < seconds)) {
      let hits = [];
      BallSim_2.step(copy, step, hits);
      t_2 = add(t_2, step);
      if (truthy(visit(copy, t_2, hits))) {
        break;
      }
    }
    return copy;
  };
  return BallSim_2;
})();

export const Referee = (() => {
  let C = Config.Court;
  let TOUCH = add(div(C.lineWidth, 2), Config.Ball.radius);
  let Referee_2 = [];
  Referee_2.serve = function (side, fromRight, outside) {
    return { "serving": true, "server": side, "box": mul(((truthy(fromRight) ? (-1) : 1)), side), "hitter": side, "bounces": 0, "tape": false, "outside": outside, "over": false };
  };
  Referee_2.rally = function (hitter, outside_2) {
    return { "serving": false, "server": hitter, "box": 0, "hitter": hitter, "bounces": 0, "tape": false, "outside": outside_2, "over": false };
  };
  Referee_2.copy = function (s) {
    return { "serving": s.serving, "server": s.server, "box": s.box, "hitter": s.hitter, "bounces": s.bounces, "tape": s.tape, "outside": s.outside, "over": s.over };
  };
  function point(s_2, winner, reason) {
    s_2.over = true;
    return { "kind": "point", "winner": winner, "reason": reason };
  }
  function fault(s_3, reason_2) {
    s_3.over = true;
    return { "kind": "fault", "winner": 0, "reason": reason_2 };
  }
  function let_(s_4) {
    s_4.over = true;
    return { "kind": "let", "winner": 0, "reason": "let" };
  }
  Referee_2.strikeServe = function (ball, bounced, player, side_2, fromRight_2, waist) {
    if ((bounced === 0)) {
      return "serveNoBounce";
    }
    if ((bounced > 1)) {
      return "serveTwice";
    }
    if ((sub(ball.y, Config.Ball.radius) > waist)) {
      return "serveHigh";
    }
    if ((add(mul(player.z, side_2), 0.2) < C.serviceLine)) {
      return "serveFoot";
    }
    if ((mul(ball.z, side_2) < C.serviceLine)) {
      return "serveCross";
    }
    let half = mul(((truthy(fromRight_2) ? 1 : (-1))), side_2);
    if (((mul(ball.x, half) < 0) || (mul(player.x, half) < 0))) {
      return "serveCentre";
    }
    return undefined;
  };
  Referee_2.racket = function (s_5, side_3, ball_2, receiver, outsideCage) {
    if (truthy(s_5.over)) {
      return undefined;
    }
    if (same(side_3, s_5.hitter)) {
      return point(s_5, neg(side_3), "doubleHit");
    }
    if (truthy(s_5.serving)) {
      if (truthy((truthy(L.t = s_5.tape) ? (s_5.bounces > 0) : L.t))) {
        return let_(s_5);
      }
      if ((s_5.bounces === 0)) {
        return point(s_5, s_5.server, "returnVolley");
      }
      if (!truthy(receiver)) {
        return point(s_5, s_5.server, "wrongReceiver");
      }
    }
    if (((mul(ball_2.z, side_3) < 0) && (s_5.bounces === 0))) {
      return point(s_5, neg(side_3), "reachOver");
    }
    if (truthy((truthy(L.t = outsideCage) ? !truthy(s_5.outside) : L.t))) {
      return point(s_5, neg(side_3), "outsideNotAllowed");
    }
    { const $r = [false, side_3, 0, false]; s_5.serving = $r[0]; s_5.hitter = $r[1]; s_5.bounces = $r[2]; s_5.tape = $r[3]; }
    return undefined;
  };
  Referee_2.ball = function (s_6, c) {
    if (truthy(s_6.over)) {
      return undefined;
    }
    let side_4 = ((c.pos.z > 0) ? 1 : (-1));
    let mine = same(side_4, s_6.hitter);
    let ground = ((c.surface === "turf") || (c.surface === "floor"));
    if ((c.surface === "tape")) {
      if (truthy((truthy(L.t = s_6.serving) ? (s_6.bounces === 0) : L.t))) {
        s_6.tape = true;
      }
      return undefined;
    }
    if (truthy(s_6.serving)) {
      if ((s_6.bounces > 0)) {
        if ((c.surface === "mesh")) {
          return fault(s_6, "serveMesh");
        }
        if (truthy(s_6.tape)) {
          return let_(s_6);
        }
        if (truthy(ground)) {
          return point(s_6, s_6.server, "ace");
        }
        return undefined;
      }
      if ((c.surface === "net")) {
        return fault(s_6, "serveNet");
      }
      if (!truthy(ground)) {
        return fault(s_6, "serveWall");
      }
      let inBox = (((!truthy(mine) && (c.surface === "turf")) && (Math.abs(c.pos.z) <= add(C.serviceLine, TOUCH))) && (mul(c.pos.x, s_6.box) >= neg(TOUCH)));
      if (!truthy(inBox)) {
        return fault(s_6, (truthy(mine) ? "serveShort" : "serveOut"));
      }
      s_6.bounces = 1;
      return undefined;
    }
    if ((s_6.bounces === 0)) {
      if (truthy(ground)) {
        if (truthy(mine)) {
          return point(s_6, neg(s_6.hitter), ((c.surface === "floor") ? "out" : "ownGround"));
        }
        if ((c.surface === "floor")) {
          return point(s_6, neg(s_6.hitter), "out");
        }
        s_6.bounces = 1;
        return undefined;
      }
      if ((c.surface === "net")) {
        return undefined;
      }
      if (!truthy(mine)) {
        return point(s_6, neg(s_6.hitter), "wallFirst");
      }
      if ((c.surface === "mesh")) {
        return point(s_6, neg(s_6.hitter), "ownMesh");
      }
      return undefined;
    }
    if ((c.surface === "net")) {
      return undefined;
    }
    if (truthy(mine)) {
      return point(s_6, s_6.hitter, "cameBack");
    }
    if (truthy(ground)) {
      return point(s_6, s_6.hitter, ((c.surface === "floor") ? "outOfReach" : "secondBounce"));
    }
    return undefined;
  };
  Referee_2.left = function (s_7) {
    if (truthy((truthy(L.t = (truthy(L.t = s_7.over) ? L.t : s_7.outside)) ? L.t : (s_7.bounces === 0)))) {
      return undefined;
    }
    return point(s_7, s_7.hitter, "outOfCourt");
  };
  Referee_2.body = function (s_8, side_5) {
    if (truthy(s_8.over)) {
      return undefined;
    }
    if (truthy((truthy(L.t = s_8.serving) ? s_8.tape : L.t))) {
      return let_(s_8);
    }
    return point(s_8, neg(side_5), "body");
  };
  Referee_2.netTouch = function (s_9, side_6) {
    if (truthy(s_9.over)) {
      return undefined;
    }
    return point(s_9, neg(side_6), "netTouch");
  };
  Referee_2.droppedRacket = function (s_10, side_7) {
    if (truthy(s_10.over)) {
      return undefined;
    }
    return point(s_10, neg(side_7), "racketDropped");
  };
  Referee_2.interrupted = function (s_11) {
    if (truthy(s_11.over)) {
      return undefined;
    }
    return let_(s_11);
  };
  return Referee_2;
})();

export const Score = (() => {
  let Score_2 = [];
  Score_2.formats = { "full": { "games": 6, "lead": 2, "tieAt": 6, "sets": 2, "tieTo": 7, "lastSet": 0 }, "fullSuper": { "games": 6, "lead": 2, "tieAt": 6, "sets": 2, "tieTo": 7, "lastSet": 10 }, "set": { "games": 6, "lead": 2, "tieAt": 6, "sets": 1, "tieTo": 7, "lastSet": 0 }, "short": { "games": 3, "lead": 1, "tieAt": 99, "sets": 1, "tieTo": 7, "lastSet": 0 }, "tiebreak": { "games": 1, "lead": 1, "tieAt": 0, "sets": 1, "tieTo": 7, "lastSet": 0 } };
  Score_2.order = ["tiebreak", "short", "set", "fullSuper", "full"];
  Score_2.deuces = ["star", "golden", "advantage"];
  function pairOf(seat) {
    return ((seat <= 2) ? 1 : 2);
  }
  Score_2.new = function (format, deuce, first) {
    let order = ((first === 1) ? [2, 4, 1, 3] : [4, 2, 3, 1]);
    let f = get(Score_2.formats, format);
    return { "format": format, "deuce": deuce, "points": [0, 0], "games": [0, 0], "sets": [0, 0], "history": [], "order": order, "turn": 1, "advantages": 0, "tie": (f.tieAt === 0), "tieTo": f.tieTo, "flipped": false, "right": undefined, "winner": 0 };
  };
  Score_2.server = function (s) {
    let at = s.turn;
    if (truthy(s.tie)) {
      at = add(at, fdiv((add(add(s.points[0], s.points[1]), 1)), 2));
    }
    return get(s.order, add(mod((sub(at, 1)), 4), 1));
  };
  Score_2.deciding = function (s_2) {
    if (truthy((truthy(L.t = (truthy(L.t = s_2.tie) ? L.t : (s_2.points[0] < 3))) ? L.t : !same(s_2.points[0], s_2.points[1])))) {
      return false;
    }
    return ((s_2.deuce === "golden") || (((s_2.deuce === "star") && (s_2.advantages >= 2))));
  };
  Score_2.fromRight = function (s_3) {
    if (truthy((truthy(L.t = Score_2.deciding(s_3)) ? (s_3.right !== undefined) : L.t))) {
      return (s_3.right === true);
    }
    return (mod((add(s_3.points[0], s_3.points[1])), 2) === 0);
  };
  Score_2.receiver = function (s_4) {
    let base = ((pairOf(Score_2.server(s_4)) === 1) ? 2 : 0);
    return add(base, ((truthy(Score_2.fromRight(s_4)) ? 2 : 1)));
  };
  Score_2.choose = function (s_5, right) {
    s_5.right = right;
  };
  function newGame(s_6) {
    { const $r = [0, 0]; s_6.points[0] = $r[0]; s_6.points[1] = $r[1]; }
    { const $r = [0, undefined]; s_6.advantages = $r[0]; s_6.right = $r[1]; }
    s_6.turn = add(mod(s_6.turn, 4), 1);
  }
  function winGame(s_7, pair, out) {
    let f_2 = get(Score_2.formats, s_7.format);
    let wasTie = s_7.tie;
    put(s_7.games, pair, add(get(s_7.games, pair), 1));
    out.push({ "kind": "game", "pair": pair });
    newGame(s_7);
    s_7.tie = false;
    let mine = get(s_7.games, pair), theirs = get(s_7.games, sub(3, pair));
    let odd = (mod((add(mine, theirs)), 2) === 1);
    if (truthy((truthy(L.t = wasTie) ? L.t : (((mine >= f_2.games) && (sub(mine, theirs) >= f_2.lead)))))) {
      s_7.history.push([s_7.games[0], s_7.games[1]]);
      put(s_7.sets, pair, add(get(s_7.sets, pair), 1));
      out.push({ "kind": "set", "pair": pair });
      if ((get(s_7.sets, pair) >= f_2.sets)) {
        s_7.winner = pair;
        out.push({ "kind": "match", "pair": pair });
        return;
      }
      { const $r = [0, 0]; s_7.games[0] = $r[0]; s_7.games[1] = $r[1]; }
      if ((((f_2.lastSet > 0) && (s_7.sets[0] === sub(f_2.sets, 1))) && (s_7.sets[1] === sub(f_2.sets, 1)))) {
        { const $r = [true, f_2.lastSet]; s_7.tie = $r[0]; s_7.tieTo = $r[1]; }
      }
    } else if ((same(mine, f_2.tieAt) && same(theirs, f_2.tieAt))) {
      { const $r = [true, f_2.tieTo]; s_7.tie = $r[0]; s_7.tieTo = $r[1]; }
    }
    if (truthy(odd)) {
      s_7.flipped = !truthy(s_7.flipped);
      out.push({ "kind": "ends", "pair": 0 });
    }
  }
  Score_2.point = function (s_8, pair_2) {
    let out_2 = [];
    if ((s_8.winner !== 0)) {
      return out_2;
    }
    let deciding = Score_2.deciding(s_8);
    put(s_8.points, pair_2, add(get(s_8.points, pair_2), 1));
    let mine_2 = get(s_8.points, pair_2), theirs_2 = get(s_8.points, sub(3, pair_2));
    out_2.push({ "kind": "point", "pair": pair_2 });
    if (truthy(s_8.tie)) {
      if (((mine_2 >= s_8.tieTo) && (sub(mine_2, theirs_2) >= 2))) {
        winGame(s_8, pair_2, out_2);
      } else if ((mod((add(mine_2, theirs_2)), 6) === 0)) {
        s_8.flipped = !truthy(s_8.flipped);
        out_2.push({ "kind": "ends", "pair": 0 });
      }
      return out_2;
    }
    if (truthy((truthy(L.t = deciding) ? L.t : (((mine_2 >= 4) && (sub(mine_2, theirs_2) >= 2)))))) {
      winGame(s_8, pair_2, out_2);
    } else if (((mine_2 >= 4) && same(mine_2, theirs_2))) {
      s_8.advantages = add(s_8.advantages, 1);
      { const $r = [3, 3]; s_8.points[0] = $r[0]; s_8.points[1] = $r[1]; }
    }
    return out_2;
  };
  Score_2.call = function (s_9) {
    if (truthy(s_9.tie)) {
      return [str(s_9.points[0]), str(s_9.points[1])];
    }
    let names = ["0", "15", "30", "40"];
    let a = s_9.points[0], b = s_9.points[1];
    if ((a > 3)) {
      return ["AD", "40"];
    }
    if ((b > 3)) {
      return ["40", "AD"];
    }
    return [get(names, add(a, 1)), get(names, add(b, 1))];
  };
  Score_2.matchPoint = function (s_10) {
    for (let pair_3 = 1, $e10 = 2; pair_3 <= $e10; pair_3 += 1) {
      let t = Score_2.copy(s_10);
      for (let $t11 = Score_2.point(t, pair_3), $k11 = listy($t11) ? null : keysOf($t11), $n11 = ($k11 || $t11).length, $i11 = 0; $i11 < $n11; $i11++) { const _ = $k11 ? $k11[$i11] : $i11 + 1, e = $k11 ? $t11[$k11[$i11]] : $t11[$i11];
        if ((e.kind === "match")) {
          return pair_3;
        }
      }
    }
    return 0;
  };
  Score_2.copy = function (s_11) {
    let history = [];
    for (let $t12 = s_11.history, $k12 = listy($t12) ? null : keysOf($t12), $n12 = ($k12 || $t12).length, $i12 = 0; $i12 < $n12; $i12++) { const __2 = $k12 ? $k12[$i12] : $i12 + 1, h = $k12 ? $t12[$k12[$i12]] : $t12[$i12];
      history.push([h[0], h[1]]);
    }
    return { "format": s_11.format, "deuce": s_11.deuce, "points": [s_11.points[0], s_11.points[1]], "games": [s_11.games[0], s_11.games[1]], "sets": [s_11.sets[0], s_11.sets[1]], "history": history, "order": s_11.order, "turn": s_11.turn, "advantages": s_11.advantages, "tie": s_11.tie, "tieTo": s_11.tieTo, "flipped": s_11.flipped, "right": s_11.right, "winner": s_11.winner };
  };
  return Score_2;
})();

export const Walk = (() => {
  let C = Config.Court;
  let BODY = 0.25;
  let Walk_2 = [];
  Walk_2.OUT = 3.6;
  Walk_2.isOut = function (p) {
    return (Math.abs(p.x) > C.halfWidth);
  };
  function inGate(z) {
    let a = Math.abs(z);
    return ((a > add(C.gateFrom, 0.12)) && (a < sub(add(C.gateFrom, C.gateWidth), 0.12)));
  }
  Walk_2.step = function (p_2, dx, dz, side, keepOff) {
    let x = add(p_2.x, dx), z_2 = add(p_2.z, dz);
    let out = Walk_2.isOut(p_2);
    let e = ((p_2.x < 0) ? (-1) : 1);
    let gate = (truthy(L.t = inGate(p_2.z)) ? inGate(z_2) : L.t);
    if (!truthy(out)) {
      if (((Math.abs(x) > sub(C.halfWidth, BODY)) && !truthy(gate))) {
        x = L.math_clamp(x, add(neg(C.halfWidth), BODY), sub(C.halfWidth, BODY));
      }
      if ((Math.abs(p_2.x) > sub(C.halfWidth, BODY))) {
        z_2 = mul(L.math_clamp(Math.abs(z_2), add(C.gateFrom, 0.13), sub(add(C.gateFrom, C.gateWidth), 0.13)), (((p_2.z < 0) ? (-1) : 1)));
      }
      z_2 = L.math_clamp(z_2, add(neg(C.halfLength), BODY), sub(C.halfLength, BODY));
    } else {
      if (((Math.abs(x) < add(C.halfWidth, BODY)) && !truthy(gate))) {
        x = mul(e, (add(C.halfWidth, BODY)));
      }
      x = L.math_clamp(x, sub(neg(C.halfWidth), Walk_2.OUT), add(C.halfWidth, Walk_2.OUT));
      z_2 = L.math_clamp(z_2, neg(C.halfLength), C.halfLength);
    }
    if ((mul(z_2, side) < keepOff)) {
      z_2 = mul(keepOff, side);
    }
    return V(x, 0, z_2);
  };
  Walk_2.route = function (p_3, goal, side_2) {
    if (same(Walk_2.isOut(p_3), Walk_2.isOut(goal))) {
      return goal;
    }
    let e_2 = (truthy(Walk_2.isOut(p_3)) ? (((p_3.x < 0) ? (-1) : 1)) : (((goal.x < 0) ? (-1) : 1)));
    let z_3 = mul(side_2, (add(C.gateFrom, div(C.gateWidth, 2))));
    if ((Math.abs(sub(p_3.z, z_3)) > 0.3)) {
      return V(mul(e_2, (add(C.halfWidth, ((truthy(Walk_2.isOut(p_3)) ? 0.6 : (-0.6)))))), 0, z_3);
    }
    return V(goal.x, 0, z_3);
  };
  return Walk_2;
})();

export const Brain = (() => {
  let STEP = BallSim.STEP;
  let C = Config.Court, P = Config.Player;
  let Brain_2 = [];
  Brain_2.levels = [{ "react": 0.42, "speed": 3.7, "timing": 1.8, "aim": 0.55, "spot": 0.3, "smart": 0.3, "power": 0.8 }, { "react": 0.3, "speed": 4.4, "timing": 1.25, "aim": 0.34, "spot": 0.18, "smart": 0.6, "power": 0.88 }, { "react": 0.22, "speed": 5, "timing": 0.85, "aim": 0.2, "spot": 0.1, "smart": 0.85, "power": 0.94 }, { "react": 0.15, "speed": 5.6, "timing": 0.55, "aim": 0.12, "spot": 0.05, "smart": 1, "power": 0.98 }];
  Brain_2.styles = { "patient": { "lob": 0.12, "smash": 0.12, "volley": 0, "glass": 0.45, "pace": (-0.15) }, "net": { "lob": 0, "smash": 0.3, "volley": 0.55, "glass": 0, "pace": 0 }, "smasher": { "lob": (-0.15), "smash": 0.85, "volley": 0.2, "glass": 0.1, "pace": 0.2 }, "lobber": { "lob": 0.34, "smash": 0.18, "volley": 0, "glass": 0.3, "pace": (-0.1) } };
  Brain_2.styleOrder = ["patient", "net", "smasher", "lobber"];
  function noise(m, Match_2) {
    return mul((sub(add(add(Match_2.random(m), Match_2.random(m)), Match_2.random(m)), 1.5)), 1.35);
  }
  Brain_2.path = function (m_2) {
    if (truthy(m_2.path)) {
      return m_2.path;
    }
    let l = m_2.launch;
    let b = BallSim.new(l.pos, l.vel, l.spin);
    let ref = (truthy(l.ref) ? Referee.copy(l.ref) : undefined);
    let points = [];
    let bounces = 0, since = 9, back = false, wall = false, result = undefined;
    for (let t = 1, $e13 = 1080; t <= $e13; t += 1) {
      let hits = [];
      BallSim.step(b, STEP, hits);
      since = add(since, STEP);
      for (let $t14 = hits, $k14 = listy($t14) ? null : keysOf($t14), $n14 = ($k14 || $t14).length, $i14 = 0; $i14 < $n14; $i14++) { const _ = $k14 ? $k14[$i14] : $i14 + 1, c = $k14 ? $t14[$k14[$i14]] : $t14[$i14];
        if ((c.name === "Ground")) {
          bounces = add(bounces, 1);
          since = 0;
          { const $r = [false, false]; back = $r[0]; wall = $r[1]; }
        } else if (((c.surface === "glass") || (c.surface === "mesh"))) {
          if ((Math.abs(c.normal.z) > 0.5)) {
            back = true;
          } else {
            wall = true;
          }
        }
        if (truthy((truthy(L.t = ref) ? !truthy(result) : L.t))) {
          result = Referee.ball(ref, c);
        }
      }
      if (truthy(result)) {
        break;
      }
      if ((mod(t, 4) === 0)) {
        points.push({ "tick": t, "pos": b.pos, "vz": b.vel.z, "vy": b.vel.y, "bounces": bounces, "since": since, "back": back, "wall": wall });
      }
    }
    m_2.path = { "points": points, "result": result };
    return m_2.path;
  };
  function speedOf(s) {
    return mul(((truthy(s.human) ? P.speed : get(Brain_2.levels, s.level).speed)), s.feel.reach);
  }
  Brain_2.option = function (m_3, s_2, side, serving) {
    let best = undefined, bestCost = Infinity;
    let style = get(Brain_2.styles, s_2.style), react = (truthy(s_2.human) ? 0.2 : get(Brain_2.levels, s_2.level).react);
    let atNet = (mul(s_2.pos.z, side) < 4.6), speed = speedOf(s_2);
    let path = Brain_2.path(m_3);
    for (let $t15 = path.points, $k15 = listy($t15) ? null : keysOf($t15), $n15 = ($k15 || $t15).length, $i15 = 0; $i15 < $n15; $i15++) { const __2 = $k15 ? $k15[$i15] : $i15 + 1, p = $k15 ? $t15[$k15[$i15]] : $t15[$i15];
      let y = p.pos.y, z = mul(p.pos.z, side);
      let t_2 = mul((sub(p.tick, m_3.tick)), STEP);
      if ((((((t_2 > 0.05) && (z > 0.12)) && (y > 0.28)) && (y < sub(P.reachHigh, 0.12))) && (((p.bounces === 1) || (((p.bounces === 0) && !truthy(serving))))))) {
        let over = (y > P.overhead);
        let out = (Math.abs(p.pos.x) > add(C.halfWidth, 0.2));
        if (((!truthy(((truthy(L.t = over) ? (p.vy > 0.5) : L.t))) && !truthy(((truthy(L.t = out) ? ((!truthy(m_3.outside) || (s_2.level < 3))) : L.t)))) && (z < add(C.halfLength, 0.1)))) {
          for (let $t16 = [1, (-1)], $k16 = listy($t16) ? null : keysOf($t16), $n16 = ($k16 || $t16).length, $i16 = 0; $i16 < $n16; $i16++) { const __3 = $k16 ? $k16[$i16] : $i16 + 1, hand = $k16 ? $t16[$k16[$i16]] : $t16[$i16];
            if ((!truthy(over) || (hand === 1))) {
              let gap = mul(mul(mul(((truthy(over) ? P.overheadSide : P.idealSide)), hand), s_2.hand), side);
              let x = sub(p.pos.x, gap), sz = add(z, 0.2);
              if (!truthy(out)) {
                x = L.math_clamp(x, (-4.7), 4.7);
                sz = L.math_clamp(sz, 0.5, 9.65);
              }
              let spot = V(x, 0, mul(sz, side));
              let miss = L.vector_magnitude(V(sub(x, (sub(p.pos.x, gap))), 0, (sub(sub(sz, z), 0.2))));
              if ((miss < 0.45)) {
                let way = L.vector_magnitude(sub(spot, s_2.pos));
                if (truthy(out)) {
                  way = add(add(Math.abs(sub(s_2.pos.z, mul(side, 0.6))), Math.abs(sub(spot.z, mul(side, 0.6)))), Math.abs(sub(spot.x, s_2.pos.x)));
                }
                let slack = sub(sub(div(t_2, m_3.pace), react), div(way, speed));
                let cost = add(add(add(add(mul(way, 0.12), mul(t_2, 0.12)), miss), (((hand < 0) ? 0.12 : 0))), (((slack < 0) ? mul(neg(slack), 9) : ((slack < 0.15) ? mul((sub(0.15, slack)), 2) : 0))));
                cost = add(cost, (truthy(over) ? add(mul(Math.abs(sub(y, 2.4)), 0.5), 0.5) : mul(Math.abs(sub(y, 1)), 0.6)));
                if ((p.bounces === 0)) {
                  cost = add(cost, sub(((truthy(atNet) ? (-0.75) : 0.95)), mul(style.volley, ((truthy(atNet) ? 1 : 0.6)))));
                  if (truthy((truthy(L.t = over) ? (z < 6.8) : L.t))) {
                    cost = sub(cost, 0.25);
                  }
                } else {
                  if ((p.since < 0.2)) {
                    cost = add(cost, 0.5);
                  }
                  if (truthy((truthy(L.t = p.back) ? L.t : p.wall))) {
                    cost = sub(cost, add(0.2, style.glass));
                  } else if ((z > 6.5)) {
                    cost = add(cost, 0.25);
                  }
                }
                if (truthy(out)) {
                  cost = add(cost, 1.2);
                }
                if ((cost < bestCost)) {
                  bestCost = cost;
                  best = { "tick": p.tick, "spot": spot, "pos": p.pos, "cost": cost, "slack": slack, "bounced": (p.bounces > 0), "over": over, "back": p.back, "wall": p.wall, "out": out };
                }
              }
            }
          }
        }
      }
    }
    return best;
  };
  function mates(m_4, pair) {
    let list = [];
    for (let $t17 = m_4.seats, $k17 = listy($t17) ? null : keysOf($t17), $n17 = ($k17 || $t17).length, $i17 = 0; $i17 < $n17; $i17++) { const __4 = $k17 ? $k17[$i17] : $i17 + 1, s_3 = $k17 ? $t17[$k17[$i17]] : $t17[$i17];
      if (same(s_3.pair, pair)) {
        list.push(s_3);
      }
    }
    return list;
  }
  Brain_2.mates = mates;
  let DEEP = { "lob": true, "serveFlat": true, "serveSlice": true, "chiquita": true, "contrapared": false };
  let OVER = { "bandeja": true, "vibora": true, "rulo": true, "smash": true, "kick": true, "x3": true, "x4": true, "volley": true, "block": true, "drop": true, "counterDrop": true, "bajada": true };
  Brain_2.launched = function (m_5, by, name_, Match_3) {
    let hitters = (truthy(by) ? by.pair : 0);
    let hitSide = (truthy(by) ? Match_3.sideOf(m_5, by.pair) : m_5.ref.hitter);
    let stay = false;
    for (let $t18 = ((hitters === 1) ? [2, 1] : [1, 2]), $k18 = listy($t18) ? null : keysOf($t18), $n18 = ($k18 || $t18).length, $i18 = 0; $i18 < $n18; $i18++) { const __5 = $k18 ? $k18[$i18] : $i18 + 1, pair_2 = $k18 ? $t18[$k18[$i18]] : $t18[$i18];
      let side_2 = Match_3.sideOf(m_5, pair_2);
      let team = mates(m_5, pair_2);
      if ((len(team) > 0)) {
        if (same(side_2, hitSide)) {
          if (truthy(by)) {
            let theirs = 0, n = 0;
            for (let $t19 = m_5.seats, $k19 = listy($t19) ? null : keysOf($t19), $n19 = ($k19 || $t19).length, $i19 = 0; $i19 < $n19; $i19++) { const __6 = $k19 ? $k19[$i19] : $i19 + 1, s_4 = $k19 ? $t19[$k19[$i19]] : $t19[$i19];
              if (!same(s_4.pair, pair_2)) {
                theirs = add(theirs, Math.abs(s_4.pos.z));
                n = add(n, 1);
              }
            }
            let free = ((n === 0) || (div(theirs, n) > 5.4));
            let up = (!truthy(stay) && ((((get(DEEP, name_) === true) || (get(OVER, name_) === true)) || free)));
            for (let $t20 = team, $k20 = listy($t20) ? null : keysOf($t20), $n20 = ($k20 || $t20).length, $i20 = 0; $i20 < $n20; $i20++) { const __7 = $k20 ? $k20[$i20] : $i20 + 1, s_5 = $k20 ? $t20[$k20[$i20]] : $t20[$i20];
              s_5.push = up;
              s_5.brain.plan = undefined;
            }
          }
        } else {
          let serving_2 = m_5.ref.serving;
          let result_2 = Brain_2.path(m_5).result;
          let leave = ((result_2 !== undefined) && same(result_2.winner, side_2));
          let pick = undefined, take = undefined;
          for (let $t21 = team, $k21 = listy($t21) ? null : keysOf($t21), $n21 = ($k21 || $t21).length, $i21 = 0; $i21 < $n21; $i21++) { const __8 = $k21 ? $k21[$i21] : $i21 + 1, s_6 = $k21 ? $t21[$k21[$i21]] : $t21[$i21];
            let allowed = (truthy(L.t = (!truthy(serving_2) || m_5.drill)) ? L.t : same(Score.receiver(m_5.score), s_6.id));
            let o = (truthy(allowed) ? Brain_2.option(m_5, s_6, side_2, serving_2) : undefined);
            s_6.brain.plan = undefined;
            if (truthy(o)) {
              let cost_2 = add(o.cost, ((truthy(s_6.human) ? (-0.35) : 0)));
              if ((((mul(o.pos.x, side_2) < 0)) === s_6.left)) {
                cost_2 = sub(cost_2, 0.12);
              }
              if ((!truthy(take) || (cost_2 < take.score))) {
                o.score = cost_2;
                { const $r = [s_6, o]; pick = $r[0]; take = $r[1]; }
              }
            }
          }
          if (truthy((truthy(L.t = (truthy(L.t = (truthy(L.t = leave) ? pick : L.t)) ? !truthy(pick.human) : L.t)) ? (Match_3.random(m_5) < get(Brain_2.levels, pick.level).smart) : L.t))) {
            { const $r = [undefined, undefined]; pick = $r[0]; take = $r[1]; }
          }
          if (truthy((truthy(L.t = pick) ? !truthy(pick.human) : L.t))) {
            let l_2 = get(Brain_2.levels, pick.level);
            pick.brain.plan = take;
            pick.brain.wait = l_2.react;
            pick.brain.lead = Math.floor(div((add(P.swingLead, mul(mul(noise(m_5, Match_3), l_2.timing), P.swingWindow))), STEP));
            pick.brain.off = V(mul(noise(m_5, Match_3), l_2.spot), 0, mul(mul(noise(m_5, Match_3), l_2.spot), 0.6));
          }
          if (truthy(take)) {
            let up_2 = (mul(take.spot.z, side_2) < 4.8);
            for (let $t22 = team, $k22 = listy($t22) ? null : keysOf($t22), $n22 = ($k22 || $t22).length, $i22 = 0; $i22 < $n22; $i22++) { const __9 = $k22 ? $k22[$i22] : $i22 + 1, s_7 = $k22 ? $t22[$k22[$i22]] : $t22[$i22];
              s_7.push = up_2;
            }
            if (((name_ === "lob") && !truthy(take.bounced))) {
              for (let $t23 = m_5.seats, $k23 = listy($t23) ? null : keysOf($t23), $n23 = ($k23 || $t23).length, $i23 = 0; $i23 < $n23; $i23++) { const __10 = $k23 ? $k23[$i23] : $i23 + 1, x_2 = $k23 ? $t23[$k23[$i23]] : $t23[$i23];
                if (!same(x_2.pair, pair_2)) {
                  x_2.push = false;
                }
              }
              stay = true;
            }
          }
          for (let $t24 = team, $k24 = listy($t24) ? null : keysOf($t24), $n24 = ($k24 || $t24).length, $i24 = 0; $i24 < $n24; $i24++) { const __11 = $k24 ? $k24[$i24] : $i24 + 1, s_8 = $k24 ? $t24[$k24[$i24]] : $t24[$i24];
            if (!same(s_8, pick)) {
              s_8.brain.wait = (truthy(s_8.human) ? 0 : get(Brain_2.levels, s_8.level).react);
            }
          }
        }
      }
    }
  };
  Brain_2.decide = function (m_6, s_9, o_2, Match_4) {
    let side_3 = Match_4.sideOf(m_6, s_9.pair), style_2 = get(Brain_2.styles, s_9.style), l_3 = get(Brain_2.levels, s_9.level);
    function r() {
      return Match_4.random(m_6);
    }
    let far = 0, n_2 = 0, sum = 0;
    for (let $t25 = m_6.seats, $k25 = listy($t25) ? null : keysOf($t25), $n25 = ($k25 || $t25).length, $i25 = 0; $i25 < $n25; $i25++) { const __12 = $k25 ? $k25[$i25] : $i25 + 1, x_3 = $k25 ? $t25[$k25[$i25]] : $t25[$i25];
      if (!same(x_3.pair, s_9.pair)) {
        far = add(far, Math.abs(x_3.pos.z));
        sum = add(sum, mul(x_3.pos.x, side_3));
        n_2 = add(n_2, 1);
      }
    }
    let depth = ((n_2 > 0) ? div(far, n_2) : 7.5), middle = ((n_2 > 0) ? div(sum, n_2) : 0);
    let theyHoldNet = (depth < 4.8);
    let z_2 = mul(o_2.spot.z, side_3), y_2 = o_2.pos.y;
    let order = { "charge": add(0.45, style_2.pace), "aimX": 0, "aimZ": 0.75, "lob": false, "touch": false };
    let corner = mul((((middle > 0.4) ? (-1) : ((middle < (-0.4)) ? 1 : ((r() < 0.5) ? (-1) : 1)))), (add(0.55, mul(0.3, r()))));
    let late = (o_2.slack < 0.05);
    if (truthy((truthy(L.t = o_2.over) ? !truthy(s_9.coach) : L.t))) {
      order.aimX = corner;
      let easy = mul((((z_2 < 2.6) ? 0.5 : ((z_2 < 3.6) ? 0.22 : 0.02))), l_3.smart);
      let appetite = add(mul(style_2.smash, (((z_2 < 3.4) ? 0.9 : ((z_2 < 4.6) ? 0.4 : 0.1)))), easy);
      if ((!truthy(late) && (r() < appetite))) {
        order.charge = 1;
        if ((r() < 0.5)) {
          order.aimX = mul(0.15, (((r() < 0.5) ? (-1) : 1)));
        } else {
          order.aimX = mul(0.95, (((corner < 0) ? (-1) : 1)));
        }
      } else if ((r() < mul(0.3, l_3.smart))) {
        order.charge = 0.68;
        order.aimZ = 0.7;
      } else if ((r() < mul(0.12, l_3.smart))) {
        order.touch = true;
        order.aimX = mul(0.9, (((corner < 0) ? (-1) : 1)));
      } else {
        order.charge = 0.25;
        order.aimZ = 0.85;
      }
    } else if (truthy(s_9.coach)) {
      for (let $t26 = m_6.seats, $k26 = listy($t26) ? null : keysOf($t26), $n26 = ($k26 || $t26).length, $i26 = 0; $i26 < $n26; $i26++) { const __13 = $k26 ? $k26[$i26] : $i26 + 1, x_4 = $k26 ? $t26[$k26[$i26]] : $t26[$i26];
        if (!same(x_4.pair, s_9.pair)) {
          order.aimX = add(mul(div(mul(x_4.pos.x, side_3), 4.3), 0.7), mul((sub(r(), 0.5)), 0.7));
        }
      }
      order.charge = add(0.15, mul(0.15, r()));
      order.aimZ = add(0.35, mul(0.4, r()));
    } else if (!truthy(o_2.bounced)) {
      order.aimX = corner;
      if ((y_2 < 0.75)) {
        order.charge = 0.2;
        order.aimX = mul(order.aimX, 0.5);
        order.aimZ = 0.6;
      } else if ((((z_2 < 3.5) && (depth > 6)) && (r() < mul(0.12, l_3.smart)))) {
        order.touch = true;
        order.charge = 0.1;
      } else {
        order.charge = add(add(0.5, mul(0.5, L.math_clamp(sub(y_2, 0.9), 0, 1))), style_2.pace);
        order.aimZ = 0.85;
      }
    } else if (((z_2 < 4.2) && (y_2 > 0.5))) {
      order.touch = (r() < mul(0.4, l_3.smart));
      order.charge = 0.3;
      order.aimX = corner;
    } else {
      let lob = add(add(((truthy(theyHoldNet) ? 0.2 : 0.04)), style_2.lob), ((truthy(late) ? 0.25 : 0)));
      if (truthy((truthy(L.t = (truthy(L.t = (truthy(L.t = o_2.back) ? (y_2 > 1.3) : L.t)) ? !truthy(late) : L.t)) ? (r() < add(0.55, style_2.pace)) : L.t))) {
        order.charge = add(0.6, mul(0.3, r()));
        order.aimX = (truthy(theyHoldNet) ? mul(corner, 0.6) : corner);
      } else if ((r() < lob)) {
        order.lob = true;
        order.charge = add(0.3, mul(0.5, r()));
        order.aimX = mul(corner, 0.8);
        order.aimZ = 0.7;
      } else if (truthy((truthy(L.t = (truthy(L.t = theyHoldNet) ? (y_2 < 1.15) : L.t)) ? (r() < mul(0.3, l_3.smart)) : L.t))) {
        order.touch = true;
        order.charge = 0.2;
        order.aimX = mul(corner, 0.5);
        order.aimZ = 0.5;
      } else {
        order.aimX = (truthy(theyHoldNet) ? mul(corner, 0.45) : corner);
        order.aimZ = (truthy(theyHoldNet) ? 0.45 : 0.85);
        order.charge = L.math_clamp(add(add(0.4, style_2.pace), mul(0.2, r())), 0.15, 0.9);
      }
    }
    order.aimX = L.math_clamp(add(order.aimX, mul(noise(m_6, Match_4), l_3.aim)), (-1), 1);
    order.aimZ = L.math_clamp(add(order.aimZ, mul(noise(m_6, Match_4), l_3.aim)), 0, 1);
    order.charge = L.math_clamp(order.charge, 0, 1);
    return order;
  };
  function serve(m_7, s_10, dt, Match_5) {
    let b_2 = s_10.brain;
    b_2.count = add(((truthy(L.t = b_2.count) ? L.t : 0)), dt);
    if ((m_7.stage === "ready")) {
      if ((b_2.count > 1.1)) {
        b_2.count = 0;
        Match_5.press(m_7, s_10.id);
      }
    } else if (((((m_7.stage === "drop") && !truthy(s_10.hit)) && (m_7.flight.bounces === 1)) && (m_7.ball.vel.y < 0.9))) {
      let l_4 = get(Brain_2.levels, s_10.level), second = (m_7.attempt === 2);
      let glass = (Match_5.random(m_7) < 0.65);
      let side_4 = Match_5.sideOf(m_7, s_10.pair);
      let box = mul(((truthy(Score.fromRight(m_7.score)) ? (-1) : 1)), side_4);
      let wide = (truthy(glass) ? 0.75 : (-0.65));
      Match_5.swing(m_7, s_10.id, { "charge": add(((truthy(second) ? 0.3 : 0.5)), mul(Match_5.random(m_7), 0.25)), "aimX": add(mul(mul(wide, box), side_4), mul(noise(m_7, Match_5), l_4.aim)), "aimZ": add(0.55, mul(mul(noise(m_7, Match_5), l_4.aim), 1.6)), "lob": false, "touch": (Match_5.random(m_7) < 0.65) });
    }
  }
  Brain_2.think = function (m_8, s_11, dt_2, Match_6) {
    let side_5 = Match_6.sideOf(m_8, s_11.pair), b_3 = s_11.brain;
    if (((!truthy(m_8.drill) && same(Score.server(m_8.score), s_11.id)) && (((m_8.stage === "ready") || (m_8.stage === "drop"))))) {
      s_11.run = 0;
      return serve(m_8, s_11, dt_2, Match_6);
    }
    let goal = s_11.pos;
    if ((m_8.stage === "live")) {
      b_3.wait = sub(((truthy(L.t = b_3.wait) ? L.t : 0)), dt_2);
      let plan = b_3.plan;
      if (truthy((truthy(L.t = plan) ? !same(m_8.ref.hitter, side_5) : L.t))) {
        goal = add(plan.spot, b_3.off);
        if (((!truthy(s_11.hit) && (s_11.busy <= 0)) && (m_8.tick >= sub(plan.tick, b_3.lead)))) {
          Match_6.swing(m_8, s_11.id, Brain_2.decide(m_8, s_11, plan, Match_6));
          b_3.plan = undefined;
        }
      } else {
        let up_3 = s_11.push;
        for (let $t27 = m_8.seats, $k27 = listy($t27) ? null : keysOf($t27), $n27 = ($k27 || $t27).length, $i27 = 0; $i27 < $n27; $i27++) { const __14 = $k27 ? $k27[$i27] : $i27 + 1, x_5 = $k27 ? $t27[$k27[$i27]] : $t27[$i27];
          if (truthy((truthy(L.t = (same(x_5.pair, s_11.pair) && x_5.human)) ? !same(x_5.id, s_11.id) : L.t))) {
            up_3 = (mul(x_5.pos.z, side_5) < 5);
          }
        }
        let home = Match_6.home(m_8, s_11, (truthy(up_3) ? add(2.5, (((s_11.style === "smasher") ? 0.4 : 0))) : 7.3));
        let pull = (truthy(m_8.ball) ? mul(L.math_clamp(m_8.ball.pos.x, (-4), 4), 0.22) : 0);
        goal = V(L.math_clamp(add(home.x, pull), (-4.4), 4.4), 0, home.z);
      }
      if (truthy(s_11.hit)) {
        goal = s_11.pos;
      } else if (truthy((truthy(L.t = m_8.ball) ? (m_8.tick > 20) : L.t))) {
        let p_2 = m_8.ball.pos, v = m_8.ball.vel;
        let rx = sub(s_11.pos.x, p_2.x), rz = sub(s_11.pos.z, p_2.z), sp = Math.sqrt(add(mul(v.x, v.x), mul(v.z, v.z)));
        if (((p_2.y < 2.1) && (sp > 1))) {
          let ahead = div((add(mul(rx, v.x), mul(rz, v.z))), sp), wide_2 = div((sub(mul(rx, v.z), mul(rz, v.x))), sp);
          if ((((ahead > 0) && (ahead < mul(sp, 0.45))) && (Math.abs(wide_2) < 0.5))) {
            let e = ((wide_2 < 0) ? (-1) : 1);
            goal = add(s_11.pos, mul(V(mul(div(v.z, sp), e), 0, mul(div(neg(v.x), sp), e)), 0.8));
          }
        }
      }
      if (truthy(((b_3.wait > 0) && plan))) {
        goal = s_11.pos;
      }
    } else if ((m_8.stage !== "dead")) {
      return;
    }
    if (truthy((truthy(L.t = Walk.isOut(s_11.pos)) ? L.t : Walk.isOut(goal)))) {
      goal = Walk.route(s_11.pos, goal, side_5);
    }
    let gap_2 = sub(goal, s_11.pos);
    let far_2 = L.vector_magnitude(gap_2);
    let want = ((far_2 < 0.03) ? 0 : Math.min(speedOf(s_11), mul(far_2, 9)));
    s_11.run = add(s_11.run, L.math_clamp(sub(want, s_11.run), mul((-22), dt_2), mul(14, dt_2)));
    if (((far_2 > 0.001) && (s_11.run > 0.02))) {
      let go = mul(gap_2, (div(Math.min(mul(s_11.run, dt_2), far_2), far_2)));
      s_11.pos = Walk.step(s_11.pos, go.x, go.z, side_5, 0.45);
    }
  };
  return Brain_2;
})();

export const CameraMath = (() => {
  let CameraMath_2 = [];
  CameraMath_2.modes = { "Full": { "strength": 1, "maxSpeed": 7.5, "limit": Math.PI }, "Soft": { "strength": 0.75, "maxSpeed": 4, "limit": L.math_rad(125) }, "Off": { "strength": 0, "maxSpeed": 4, "limit": Math.PI } };
  CameraMath_2.order = ["Full", "Soft", "Off"];
  CameraMath_2.wrap = function (a) {
    return sub(mod((add(a, Math.PI)), (mul(2, Math.PI))), Math.PI);
  };
  CameraMath_2.damp = function (now, goal, vel, time, maxSpeed, dt) {
    let w = div(2, Math.max(time, 0.001));
    let x = mul(w, dt);
    let decay = div(1, (add(add(add(1, x), mul(mul(0.48, x), x)), mul(mul(mul(0.235, x), x), x))));
    let gap = L.math_clamp(sub(now, goal), mul(neg(maxSpeed), time), mul(maxSpeed, time));
    let aim = sub(now, gap);
    let temp = mul((add(vel, mul(w, gap))), dt);
    let out = add(aim, mul((add(gap, temp)), decay));
    return [out, mul((sub(vel, mul(w, temp))), decay)];
  };
  CameraMath_2.angles = function (eye, at) {
    let d = sub(at, eye);
    let flat = Math.sqrt(add(mul(d.x, d.x), mul(d.z, d.z)));
    return [Math.atan2(neg(d.x), neg(d.z)), Math.atan2(d.y, Math.max(flat, 0.35))];
  };
  CameraMath_2.goal = function (eye_2, ball, mode, was) {
    let [yaw, pitch] = CameraMath_2.angles(eye_2, ball);
    if ((((Math.abs(yaw) > L.math_rad(140)) && (mul(yaw, was) < 0)) && (Math.abs(was) > L.math_rad(40)))) {
      yaw = add(yaw, ((was > 0) ? mul(2, Math.PI) : mul((-2), Math.PI)));
    }
    yaw = L.math_clamp(mul(yaw, mode.strength), sub(neg(mode.limit), 0.7), add(mode.limit, 0.7));
    return [yaw, L.math_clamp(mul(mul(pitch, mode.strength), 0.8), L.math_rad((-50)), L.math_rad(60))];
  };
  return CameraMath_2;
})();

export const Cinema = (() => {
  let Cinema_2 = [];
  let v = V;
  Cinema_2.INTRO = 6.8;
  Cinema_2.REPLAY = 4.4;
  Cinema_2.HOLD = 1.35;
  Cinema_2.WIN = 5.5;
  function ease(t) {
    let k = L.math_clamp(t, 0, 1);
    return mul(mul(k, k), (sub(3, mul(2, k))));
  }
  function shot(eye, at, fov, open, focus) {
    return { "eye": eye, "at": at, "fov": fov, "open": open, "focus": (truthy(L.t = focus) ? L.t : L.vector_magnitude(sub(at, eye))) };
  }
  function glide(a, b, atA, atB, t_2, fov_2, open_2, focus_2) {
    let k_2 = add(mul(ease(t_2), 0.35), mul(L.math_clamp(t_2, 0, 1), 0.65));
    return shot(add(a, mul((sub(b, a)), k_2)), add(atA, mul((sub(atB, atA)), k_2)), fov_2, open_2, focus_2);
  }
  let ENTER = { "club": [v((-13), 6.4, 14.5), v((-8.6), 4.2, 12.4), v(1, 1.4, (-4)), v(0, 0.9, (-1))], "sunset": [v(10.5, 1.9, 15), v(6.4, 4.9, 13.6), v((-3), 3, (-14)), v((-0.5), 1, (-2))], "rooftop": [v((-9.5), 6.8, 14.6), v((-4.4), 4.6, 13.4), v(2, 5, (-16)), v(0, 1.2, (-3))], "arena": [v((-7.4), 6.6, 15), v((-2.4), 4.2, 12.6), v(1, 2.6, (-8)), v(0, 1, (-2))] };
  Cinema_2.intro = function (venue, t_3, side, who) {
    if ((t_3 < 2.6)) {
      let e = (truthy(L.t = get(ENTER, venue)) ? L.t : ENTER.club);
      return glide(e[0], e[1], e[2], e[3], div(t_3, 2.6), 52, 0);
    } else if ((t_3 < 4.6)) {
      return glide(v((-3.9), 0.3, mul(1.5, side)), v((-1.5), 0.52, mul(2.2, side)), v(0.6, 0.75, mul((-1.4), side)), v(1.6, 0.8, mul((-1.6), side)), div((sub(t_3, 2.6)), 2), 44, 0.9, 3.2);
    }
    let p = (truthy(L.t = who) ? L.t : v(1.5, 0, mul((-7), side)));
    let z = ((Math.abs(p.z) < 4.6) ? add(p.z, mul(side, 1.2)) : add(p.z, mul(side, 2.9)));
    let s = ((p.x > 0) ? (-1) : 1);
    return glide(v(add(p.x, mul(s, 1.9)), 1, z), v(add(p.x, mul(s, 0.9)), 1.2, z), v(p.x, 1.25, p.z), v(p.x, 1.35, p.z), div((sub(t_3, 4.6)), 2.2), 40, 0.9);
  };
  Cinema_2.menu = function (t_4) {
    let LONG = 13;
    let n = mod((fdiv(t_4, LONG)), 4), u = div((mod(t_4, LONG)), LONG);
    let dark = Math.max(0, sub(1, div(Math.min(mod(t_4, LONG), sub(LONG, mod(t_4, LONG))), 0.5)));
    if ((n === 0)) {
      return [shot(v(mul(Math.sin(sub(mul(u, 1.6), 0.8)), 3.6), 4.3, 13.2), v(0, 0.4, 0), 48, 0), dark];
    } else if ((n === 1)) {
      return [glide(v((-3.6), 0.55, 5.8), v((-1.2), 0.85, 6.4), v(1.5, 1, (-3)), v(0.4, 1, (-3)), u, 46, 0.35, 7), dark];
    } else if ((n === 2)) {
      return [glide(v(4.3, 1.9, 9.2), v(4.2, 2.3, 7.4), v((-1.6), 0.9, 0), v((-1.2), 0.9, (-2.5)), u, 50, 0.25, 9), dark];
    }
    return [glide(v((-4.4), 5.6, (-12.6)), v(3.8, 4.4, (-12.9)), v(0, 0.2, 1), v(0, 0.4, 0.5), u, 46, 0), dark];
  };
  Cinema_2.win = function (t_5, centre, side_2) {
    let a_2 = add((sub(mul(t_5, 0.2), 0.55)), (((side_2 > 0) ? Math.PI : 0)));
    let far = sub(4.1, mul(ease(div(t_5, 5)), 0.8));
    let eye_2 = v(L.math_clamp(add(centre.x, mul(Math.sin(a_2), far)), (-4.6), 4.6), add(0.95, mul(t_5, 0.09)), L.math_clamp(add(centre.z, mul(Math.cos(a_2), far)), (-9.6), 9.6));
    return shot(eye_2, v(centre.x, 1.25, centre.z), 44, 0.8);
  };
  let WORTH = { "x3": true, "x4": true, "contrapared": true, "recovery": true, "bajada": true, "kick": true, "vibora": true, "counterDrop": true };
  Cinema_2.great = function (name_, shots, winner, since) {
    return (((since >= 2) && (shots >= 2)) && ((truthy(L.t = (truthy(L.t = (truthy(L.t = ((truthy(L.t = winner) ? (get(WORTH, name_) === true) : L.t))) ? L.t : (shots >= 11))) ? L.t : ((truthy(L.t = winner) ? (shots >= 7) : L.t)))) ? L.t : ((truthy(L.t = (truthy(L.t = winner) ? (since >= 6) : L.t)) ? (shots >= 4) : L.t)))));
  };
  Cinema_2.tape = function () {
    return { "rows": [], "first": 1, "last": 0, "t": 0, "hits": [] };
  };
  Cinema_2.record = function (tape, dt, row) {
    tape.t = add(tape.t, dt);
    row.t = tape.t;
    tape.last = add(tape.last, 1);
    put(tape.rows, tape.last, row);
    while (((tape.first < tape.last) && (get(tape.rows, tape.first).t < sub(tape.t, 7)))) {
      put(tape.rows, tape.first, undefined);
      tape.first = add(tape.first, 1);
    }
  };
  Cinema_2.hit = function (tape_2, by, pos) {
    tape_2.hits.push({ "t": tape_2.t, "by": by, "pos": pos });
    if ((len(tape_2.hits) > 6)) {
      L.table_remove(tape_2.hits, 1);
    }
  };
  Cinema_2.start = function (tape_3) {
    let h = get(tape_3.hits, len(tape_3.hits));
    if ((!truthy(h) || (sub(tape_3.last, tape_3.first) < 10))) {
      return undefined;
    }
    let from = Math.max(get(tape_3.rows, tape_3.first).t, sub(h.t, 0.95));
    let at_2 = tape_3.first;
    while (((at_2 < tape_3.last) && (get(tape_3.rows, at_2).t < from))) {
      at_2 = add(at_2, 1);
    }
    let side_3 = ((h.pos.z >= 0) ? 1 : (-1));
    return { "tape": tape_3, "at": at_2, "t": from, "till": Math.min(tape_3.t, add(h.t, 0.95)), "hit": h.t, "by": h.by, "spot": h.pos, "side": side_3, "look": h.pos, "x": ((h.pos.x > 0) ? (-3.9) : 3.9), "clock": 0, "done": false };
  };
  Cinema_2.pace = function (r) {
    let d = sub(r.t, r.hit);
    if ((d < (-0.16))) {
      return 0.72;
    } else if ((d < 0.16)) {
      return 0.19;
    }
    return 0.5;
  };
  Cinema_2.play = function (r_2, dt_2) {
    r_2.clock = add(r_2.clock, dt_2);
    r_2.t = Math.min(r_2.till, add(r_2.t, mul(dt_2, Cinema_2.pace(r_2))));
    let rows = r_2.tape.rows, passed = [];
    while (((r_2.at < r_2.tape.last) && (get(rows, add(r_2.at, 1)).t <= r_2.t))) {
      r_2.at = add(r_2.at, 1);
      passed.push(get(rows, r_2.at));
    }
    r_2.done = ((r_2.t >= r_2.till) || (r_2.clock > Cinema_2.REPLAY));
    let a_3 = get(rows, r_2.at), b_2 = get(rows, Math.min(add(r_2.at, 1), r_2.tape.last));
    return [a_3, b_2, L.math_clamp(div((sub(r_2.t, a_3.t)), Math.max(sub(b_2.t, a_3.t), 0.001)), 0, 1), passed];
  };
  Cinema_2.watch = function (r_3, dt_3, ball) {
    let before = (r_3.t < add(r_3.hit, 0.05));
    let body = v(r_3.spot.x, Math.max(1, mul(r_3.spot.y, 0.6)), r_3.spot.z);
    let goal = (truthy((truthy(L.t = before) ? L.t : !truthy(ball))) ? add(body, mul((sub(((truthy(L.t = ball) ? L.t : body)), body)), 0.3)) : add(body, mul((sub(ball, body)), 0.72)));
    r_3.look = add(r_3.look, mul((sub(goal, r_3.look)), (sub(1, L.math_exp(mul(neg(dt_3), ((truthy(before) ? 6 : 9))))))));
    let eye_3 = v(add(r_3.x, mul(mul(r_3.clock, 0.08), (((r_3.x > 0) ? (-1) : 1)))), add(1.05, mul(r_3.clock, 0.07)), mul(neg(r_3.side), (((Math.abs(r_3.spot.z) < 4) ? 7.6 : 4.4))));
    let far_2 = L.vector_magnitude(sub(body, eye_3));
    return shot(eye_3, r_3.look, L.math_clamp(div(330, far_2), 26, 52), 0.7, (truthy(before) ? far_2 : L.vector_magnitude(sub(r_3.look, eye_3))));
  };
  return Cinema_2;
})();

export const Drills = (() => {
  function d(id, group, kind, skill, level, balls, o) {
    return { "id": id, "group": group, "kind": kind, "skill": skill, "level": level, "balls": balls, "from": (truthy(L.t = o.from) ? L.t : [0, 1, (-7)]), "target": (truthy(L.t = o.target) ? L.t : [1.2, 6.3]), "jitter": (truthy(L.t = o.jitter) ? L.t : [0.8, 0.3]), "speed": (truthy(L.t = o.speed) ? L.t : 11), "top": (truthy(L.t = o.top) ? L.t : 0), "clear": (truthy(L.t = o.clear) ? L.t : 0.4), "mirror": (o.mirror !== false), "stand": (truthy(L.t = o.stand) ? L.t : [0.6, 7.2]), "want": (truthy(L.t = o.want) ? L.t : []), "zone": (truthy(L.t = o.zone) ? L.t : []), "walls": (truthy(L.t = o.walls) ? L.t : []), "serve": (o.serve === true) };
  }
  let Drills_2 = [];
  let BACK = "BackGlass", SIDE = "SideGlass";
  Drills_2.list = [d("back", "glass", "shot", "glass", 1, 10, { "from": [0, 1.2, (-7)], "target": [1.4, 7.6], "jitter": [1.2, 0.3], "speed": 13, "top": (-20), "walls": [BACK], "want": ["backExit", "bajada", "doubleExit"], "zone": [(-5), 5, 5, 10] }), d("side", "glass", "shot", "glass", 1, 10, { "from": [(-3.2), 1.1, (-6)], "target": [4, 6.9], "jitter": [0.15, 0.2], "speed": 13, "clear": 0.35, "walls": [SIDE], "want": ["sideExit", "doubleExit"], "zone": [(-5), 5, 5, 10] }), d("corner", "glass", "shot", "glass", 2, 10, { "from": [(-3.4), 1.2, (-6)], "target": [3.7, 7], "jitter": [0.15, 0.15], "speed": 15, "clear": 0.3, "walls": [SIDE, BACK], "want": ["doubleExit", "backExit", "bajada"], "zone": [(-5), 5, 4, 10] }), d("bajada", "glass", "shot", "glass", 3, 8, { "from": [0, 0.9, (-6.5)], "target": [1.2, 6.9], "jitter": [1.2, 0.2], "speed": 8.6, "top": 60, "clear": 3, "walls": [BACK], "want": ["bajada"], "zone": [(-5), 5, 5, 10], "stand": [0.6, 7] }), d("contrapared", "glass", "shot", "glass", 4, 8, { "from": [0, 0.9, (-6)], "target": [0.6, 9.1], "jitter": [1, 0.1], "speed": 6.6, "top": (-40), "clear": 2.2, "want": ["contrapared"], "stand": [0.2, 8.6] }), d("volley", "net", "shot", "net", 1, 10, { "target": [0.8, 7.4], "speed": 14, "clear": 0.32, "want": ["volley", "block"], "zone": [1.5, 5, 6, 10], "stand": [0, 2.6] }), d("dropvolley", "net", "shot", "net", 3, 8, { "target": [0.7, 6.8], "speed": 13, "clear": 0.32, "want": ["drop"], "zone": [(-5), 5, 0, 3.6], "stand": [0, 2.4] }), d("reflex", "net", "endless", "reflex", 1, 0, { "target": [0, 7], "jitter": [2, 0.8], "speed": 11, "clear": 0.34, "want": ["volley", "block"], "stand": [0, 2.6] }), d("bandeja", "air", "shot", "air", 1, 8, { "from": [0, 0.9, (-6.5)], "target": [0.8, 6.4], "jitter": [1, 0.3], "speed": 6.6, "clear": 2.4, "want": ["bandeja"], "zone": [(-5), 5, 6.5, 10], "stand": [0.4, 3.4] }), d("vibora", "air", "shot", "air", 3, 8, { "from": [0, 0.9, (-6.5)], "target": [0.8, 6.4], "jitter": [1, 0.3], "speed": 6.6, "clear": 2.4, "want": ["vibora"], "zone": [(-5), 5, 5.5, 10], "stand": [0.4, 3.8] }), d("smash", "air", "shot", "air", 2, 8, { "from": [0, 0.9, (-6.5)], "target": [0.6, 4.4], "jitter": [1, 0.2], "speed": 5.8, "clear": 2.4, "want": ["smash", "kick", "x3", "x4"], "stand": [0.2, 2.6] }), d("lob", "tactic", "shot", "lob", 1, 8, { "from": [0, 1, (-3)], "target": [1, 6.6], "jitter": [1.4, 0.4], "speed": 10, "clear": 0.3, "want": ["lob"], "zone": [(-5), 5, 6.5, 10] }), d("chiquita", "tactic", "shot", "lob", 2, 8, { "from": [0, 1, (-3)], "target": [1, 6.4], "jitter": [1.4, 0.4], "speed": 10, "clear": 0.3, "want": ["chiquita"], "zone": [(-5), 5, 1.5, 4.8] }), d("return", "tactic", "shot", "serve", 1, 8, { "from": [(-1.2), 0.8, (-7.4)], "target": [2.4, 5.2], "jitter": [1, 0.4], "speed": 14, "top": (-20), "clear": 0.12, "stand": [2.6, 8], "serve": true, "mirror": true, "zone": [(-5), 5, 5, 10] }), d("serve", "tactic", "serve", "serve", 1, 8, { "zone": [2.6, 5, 3.5, 7] }), d("read1", "head", "read", "read", 1, 8, { "from": [0, 1.2, (-7)], "target": [1.2, 7.5], "jitter": [1.8, 0.5], "speed": 13, "top": (-20), "walls": [BACK] }), d("read2", "head", "read", "read", 2, 8, { "from": [(-3.3), 1.2, (-6)], "target": [3.8, 6.9], "jitter": [0.35, 0.4], "speed": 14, "clear": 0.32, "walls": [SIDE] }), d("decide", "head", "decide", "mind", 1, 8, []), d("place", "head", "place", "mind", 1, 6, []), d("rally", "net", "rally", "rally", 1, 0, { "target": [0.8, 6.4], "jitter": [1, 0.4], "speed": 10, "clear": 0.5, "stand": [0.8, 7] })];
  Drills_2.find = function (id_2) {
    for (let $t28 = Drills_2.list, $k28 = listy($t28) ? null : keysOf($t28), $n28 = ($k28 || $t28).length, $i28 = 0; $i28 < $n28; $i28++) { const _ = $k28 ? $k28[$i28] : $i28 + 1, x = $k28 ? $t28[$k28[$i28]] : $t28[$i28];
      if (same(x.id, id_2)) {
        return x;
      }
    }
    return Drills_2.list[0];
  };
  Drills_2.scenes = [{ "id": "s1", "me": [2.2, 8.2], "mate": [(-2.4), 7.6], "a": [(-2.3), 2.4], "b": [2.3, 2.4], "ball": [1.6, 1, 8], "options": ["a_lob", "a_hard", "a_drop"], "best": "a_lob", "ok": "" }, { "id": "s2", "me": [2.2, 8.4], "mate": [(-2.4), 7.6], "a": [(-2.3), 4.6], "b": [2.3, 4.8], "ball": [1.7, 0.5, 8.1], "options": ["a_chiquita", "a_hard", "a_smash"], "best": "a_chiquita", "ok": "" }, { "id": "s3", "me": [2.2, 3.6], "mate": [(-2.4), 3.2], "a": [(-2.3), 8], "b": [2.3, 8], "ball": [2, 2.5, 4], "options": ["a_bandeja", "a_smash", "a_glass"], "best": "a_bandeja", "ok": "" }, { "id": "s4", "me": [1.8, 1.9], "mate": [(-2.4), 2.4], "a": [(-2.3), 7.6], "b": [2.3, 8], "ball": [1.7, 2.6, 1.7], "options": ["a_smash", "a_bandeja", "a_lob"], "best": "a_smash", "ok": "" }, { "id": "s5", "me": [2.2, 6.6], "mate": [(-2.4), 6.4], "a": [(-2.3), 3], "b": [2.3, 3], "ball": [2, 1.7, 5.8], "options": ["a_glass", "a_volley", "a_smash"], "best": "a_glass", "ok": "" }, { "id": "s6", "me": [2.2, 2.4], "mate": [(-2.4), 2.4], "a": [(-2.3), 7.8], "b": [2.3, 8], "ball": [1.6, 0.5, 2], "options": ["a_deepsoft", "a_hard", "a_drop"], "best": "a_deepsoft", "ok": "" }, { "id": "s7", "me": [2.2, 2.4], "mate": [(-2.4), 2.4], "a": [(-2.3), 9], "b": [2.3, 8.8], "ball": [1.6, 1.2, 2.1], "options": ["a_corner", "a_drop", "a_middleback"], "best": "a_corner", "ok": "a_drop" }, { "id": "s8", "me": [2.4, 9], "mate": [(-2.4), 7.6], "a": [(-2.3), 2], "b": [2.3, 2], "ball": [2.4, 0.5, 9.5], "options": ["a_contrapared", "a_hard", "a_wait"], "best": "a_contrapared", "ok": "" }, { "id": "s9", "me": [2.2, 8], "mate": [(-2.4), 7.6], "a": [(-2.3), 7.4], "b": [2.3, 7.6], "ball": [1.7, 0.9, 7.6], "options": ["a_deepup", "a_drop", "a_hard"], "best": "a_deepup", "ok": "a_lob" }, { "id": "s10", "me": [2.2, 7.6], "mate": [(-2.4), 7.6], "a": [(-2.3), 2.2], "b": [2.3, 2.2], "ball": [1.9, 1.7, 7.9], "options": ["a_bajada", "a_drop", "a_wait"], "best": "a_bajada", "ok": "" }, { "id": "s11", "me": [2.2, 5], "mate": [(-2.4), 2.6], "a": [(-2.3), 7.8], "b": [2.3, 7.8], "ball": [2.1, 2.7, 5.6], "options": ["a_bandeja", "a_smash", "a_volley"], "best": "a_bandeja", "ok": "" }, { "id": "s12", "me": [2.2, 7.6], "mate": [(-2.4), 7.6], "a": [(-0.6), 2.2], "b": [3.4, 2.4], "ball": [1.8, 0.9, 7.6], "options": ["a_middle", "a_atbody", "a_drop"], "best": "a_middle", "ok": "a_lob" }];
  Drills_2.spots = [{ "id": "p1", "mate": [(-2.2), 2.6], "a": [(-2.3), 7.8], "b": [2.3, 8], "ball": [2, 0.8, (-8)], "start": [2.4, 6], "best": [2.2, 2.6] }, { "id": "p2", "mate": [(-2.2), 7.6], "a": [(-2.3), 2.4], "b": [2.3, 2.4], "ball": [2, 1.1, (-2.2)], "start": [2.4, 4], "best": [2.3, 7.5] }, { "id": "p3", "mate": [(-3), 2.6], "a": [(-3.4), 8], "b": [1.6, 7.8], "ball": [(-3.6), 0.8, (-8.2)], "start": [3.4, 2.6], "best": [1.2, 2.6] }, { "id": "p4", "mate": [(-2.4), 7.4], "a": [(-2.3), 2.6], "b": [2.3, 3], "ball": [2.2, 2.6, (-3)], "start": [2.4, 3], "best": [2.3, 7.7] }, { "id": "p5", "mate": [(-2.2), 2.6], "a": [(-2.4), 7.6], "b": [2.3, 8], "ball": [1.6, 0.9, (-7.5)], "start": [1.6, 7.5], "best": [2.2, 2.7] }, { "id": "p6", "mate": [(-0.6), 7.6], "a": [(-2.3), 2.4], "b": [2.3, 2.6], "ball": [(-2.2), 1.1, (-2.3)], "start": [3.8, 7.6], "best": [2.8, 7.5] }];
  Drills_2.sessions = [{ "id": "quick", "minutes": 5, "list": ["read1", "decide", "volley"] }, { "id": "full", "minutes": 10, "list": ["read1", "back", "decide", "bandeja", "lob", "reflex"] }, { "id": "deep", "minutes": 15, "list": ["read2", "side", "corner", "place", "decide", "chiquita", "bandeja", "serve", "reflex"] }];
  Drills_2.skills = ["read", "glass", "net", "air", "lob", "serve", "mind", "reflex"];
  return Drills_2;
})();

export const Shots = (() => {
  let R = Config.Ball.radius, G = Config.Ball.gravity;
  let Shots_2 = [];
  function kind(soft, hard, top, side, clear, depth, risk) {
    return { "soft": soft, "hard": hard, "top": top, "side": side, "clear": clear, "depth": depth, "risk": risk };
  }
  Shots_2.kinds = { "serveFlat": kind(13, 19, 0, 0, 0.12, 5.6, 0.5), "serveSlice": kind(11, 16, (-70), 90, 0.12, 5.8, 0.4), "forehand": kind(11, 19, 90, 0, 0.25, 7.6, 0.4), "backhand": kind(10.5, 17.5, 40, 0, 0.25, 7.4, 0.4), "slice": kind(9.5, 15, (-110), 0, 0.2, 7.6, 0.35), ["return"]: kind(10.5, 17, 30, 0, 0.3, 7.4, 0.4), "volley": kind(11, 18, (-60), 0, 0.15, 7.8, 0.3), "block": kind(8.5, 11, (-30), 0, 0.2, 6.4, 0.15), "half": kind(8.5, 13, 10, 0, 0.25, 6.6, 0.6), "lob": kind(6.2, 7.6, (-20), 0, 2.6, 8.4, 0.35), "chiquita": kind(7.6, 9.5, 35, 0, 0.1, 3.4, 0.4), "drop": kind(4.6, 6, (-90), 0, 0.18, 1.9, 0.65), "counterDrop": kind(4.2, 5.6, (-40), 40, 0.15, 1.5, 0.6), "backExit": kind(10, 17, 50, 0, 0.3, 7.6, 0.3), "sideExit": kind(9.5, 16, 40, 0, 0.3, 7.4, 0.35), "doubleExit": kind(8.5, 14, 20, 0, 0.35, 7.2, 0.4), "bajada": kind(15, 23, 40, 0, 0.1, 7.2, 0.6), "contrapared": kind(9, 13, 0, 0, 0.4, 6.8, 0.75), "bandeja": kind(12, 17, (-90), 40, 0.3, 8.2, 0.25), "vibora": kind(16, 22, (-50), 170, 0.12, 7.6, 0.5), "rulo": kind(12, 17, 70, (-170), 0.25, 7.2, 0.5), "smash": kind(22, 33, 20, 0, 0.05, 6.6, 0.6), "kick": kind(22, 34, 200, 0, 0.05, 6, 0.75), "x3": kind(22, 36, 220, 60, 0.05, 5, 0.85), "x4": kind(24, 38, 150, 0, 0.05, 3, 0.9), "recovery": kind(6, 10, 0, 0, 1.2, 6, 0.6) };
  Shots_2.choose = function (m) {
    if (truthy(m.outside)) {
      return "recovery";
    }
    if (truthy((truthy(L.t = (truthy(L.t = (truthy(L.t = (truthy(L.t = m.bounced) ? (m.behind > 0.15) : L.t)) ? (m.depth > 7.8) : L.t)) ? (m.forward < 2.2) : L.t)) ? (m.height < 1.6) : L.t))) {
      return "contrapared";
    }
    if (truthy(m.wantLob)) {
      return "lob";
    }
    let wide = (Math.abs(m.aimX) > 0.6);
    if (((m.height > Config.Player.overhead) && !truthy(m.back))) {
      if (truthy(m.wantTouch)) {
        return (truthy(wide) ? "rulo" : "bandeja");
      }
      if (((m.charge > 0.8) && (m.netDistance < 4.2))) {
        return (truthy(wide) ? "x3" : ((m.netDistance < 2.8) ? "x4" : "kick"));
      }
      if (((m.charge > 0.8) && (m.netDistance < 5))) {
        return "kick";
      }
      if ((m.charge > 0.5)) {
        return ((m.netDistance < 3.6) ? "smash" : "vibora");
      }
      return "bandeja";
    }
    if (!truthy(m.bounced)) {
      if (truthy((truthy(L.t = m.wantTouch) ? (m.netDistance < 5) : L.t))) {
        return ((m.charge < 0.5) ? "drop" : "volley");
      }
      return (((m.charge < 0.15) || (m.speed > 20)) ? "block" : "volley");
    }
    if (truthy((truthy(L.t = (truthy(L.t = m.isReturn) ? !truthy(m.back) : L.t)) ? !truthy(m.sideWall) : L.t))) {
      return (truthy(m.wantTouch) ? "chiquita" : "return");
    }
    if (truthy((truthy(L.t = m.back) ? L.t : m.sideWall))) {
      if (truthy((truthy(L.t = m.wantTouch) ? (m.charge < 0.5) : L.t))) {
        return "chiquita";
      }
      if (truthy((truthy(L.t = (truthy(L.t = m.back) ? (m.height > 1.25) : L.t)) ? (m.charge > 0.45) : L.t))) {
        return "bajada";
      }
      return (truthy((truthy(L.t = m.back) ? m.sideWall : L.t)) ? "doubleExit" : (truthy(m.back) ? "backExit" : "sideExit"));
    }
    if (truthy(m.wantTouch)) {
      if (truthy((truthy(L.t = m.short) ? (m.netDistance < 4) : L.t))) {
        return "counterDrop";
      }
      if ((m.charge < 0.5)) {
        return ((m.netDistance < 4) ? "drop" : "chiquita");
      }
      return "slice";
    }
    if (((m.sinceBounce < 0.13) && (m.height < 0.55))) {
      return "half";
    }
    return ((m.side >= 0) ? "forehand" : "backhand");
  };
  function flight(from, vel, spin) {
    let b = BallSim.new(from, vel, spin), t = 0, clear_2 = Infinity;
    while ((t < 5)) {
      let was = b.pos;
      BallSim.fly(b, div(1, 120));
      t = add(t, div(1, 120));
      if ((((was.z > 0)) !== ((b.pos.z > 0)))) {
        let k = div(was.z, (sub(was.z, b.pos.z)));
        let p = add(was, mul((sub(b.pos, was)), k));
        clear_2 = sub(sub(p.y, R), Court.netHeight(p.x));
      }
      if (((b.pos.y <= R) && (b.vel.y < 0))) {
        let k_2 = div((sub(was.y, R)), Math.max(0.000001, sub(was.y, b.pos.y)));
        return [add(was, mul((sub(b.pos, was)), k_2)), clear_2, t];
      }
    }
    return [b.pos, clear_2, t];
  }
  Shots_2.flight = flight;
  Shots_2.solve = function (from_2, target, speed, top_2, side_2, clear_3) {
    let flat = V(sub(target.x, from_2.x), 0, sub(target.z, from_2.z));
    let dist = L.vector_magnitude(flat);
    let dir = div(flat, Math.max(dist, 0.001));
    let up = V(0, 1, 0);
    let best = undefined;
    let h = speed;
    for (let _ = 1, $e29 = 16; _ <= $e29; _ += 1) {
      let aim = dir, t_2 = div(dist, h);
      let vy = div((add(sub(R, from_2.y), mul(mul(mul(0.5, G), t_2), t_2))), t_2);
      let spin_2 = add(mul(L.vector_cross(up, dir), top_2), mul(up, side_2));
      let land = from_2, gap = 0, time = 0;
      let err = Infinity;
      for (let __2 = 1, $e30 = 9; __2 <= $e30; __2 += 1) {
        { const $r = flight(from_2, add(mul(aim, h), mul(up, vy)), spin_2); land = $r[0]; gap = $r[1]; time = $r[2]; }
        let off = sub(land, from_2);
        let along = L.vector_dot(off, dir);
        let wide_2 = sub(off, mul(dir, along));
        err = add(Math.abs(sub(along, dist)), Math.sqrt(add(mul(wide_2.x, wide_2.x), mul(wide_2.z, wide_2.z))));
        if ((err < 0.02)) {
          break;
        }
        let more = flight(from_2, add(mul(aim, h), mul(up, (add(vy, 0.05)))), spin_2)[0];
        let slope = div((sub(L.vector_dot(sub(more, from_2), dir), along)), 0.05);
        if ((slope < 0.02)) {
          break;
        }
        vy = add(vy, L.math_clamp(div((sub(dist, along)), slope), (-3), 3));
        aim = L.vector_normalize(sub(aim, mul(V(wide_2.x, 0, wide_2.z), (div(1, Math.max(1, along))))));
      }
      let crosses = (((from_2.z > 0)) !== ((target.z > 0)));
      let ok = ((err < 0.15) && ((!truthy(crosses) || (gap >= clear_3))));
      let found = { "vel": add(mul(aim, h), mul(up, vy)), "spin": spin_2, "clear": gap, "time": time, "ok": ok };
      if (truthy(ok)) {
        return found;
      }
      if (((err < 0.15) && ((!truthy(best) || (gap > best.clear))))) {
        best = found;
      }
      h = mul(h, (((err >= 0.15) && (L.vector_dot(sub(land, from_2), dir) < dist)) ? 1.07 : 0.92));
    }
    return (truthy(L.t = best) ? L.t : { "vel": add(mul(dir, h), mul(up, 5)), "spin": L.zero, "clear": 0, "time": 0, "ok": false });
  };
  function outcome(from_3, vel_2, spin_3) {
    let b_2 = BallSim.new(from_3, vel_2, spin_3), bounces = 0, side_3 = ((from_3.z > 0) ? 1 : (-1));
    let first = from_3;
    for (let __3 = 1, $e31 = 420; __3 <= $e31; __3 += 1) {
      let hits = [];
      BallSim.step(b_2, div(1, 120), hits);
      for (let $t32 = hits, $k32 = listy($t32) ? null : keysOf($t32), $n32 = ($k32 || $t32).length, $i32 = 0; $i32 < $n32; $i32++) { const __4 = $k32 ? $k32[$i32] : $i32 + 1, c = $k32 ? $t32[$k32[$i32]] : $t32[$i32];
        if ((c.name === "Ground")) {
          bounces = add(bounces, 1);
          if ((bounces === 1)) {
            if (((mul(c.pos.z, side_3) > 0) || (c.surface === "floor"))) {
              return ["bad", c.pos, first];
            }
            first = c.pos;
          } else {
            return ["in", c.pos, first];
          }
        } else if (((bounces === 0) && (c.surface !== "tape"))) {
          return ["bad", c.pos, first];
        }
      }
      if ((bounces > 0)) {
        if ((mul(b_2.pos.z, side_3) > 0.1)) {
          return ["back", b_2.pos, first];
        }
        if ((Math.abs(b_2.pos.z) > add(Config.Court.halfLength, 0.1))) {
          return ["x4", b_2.pos, first];
        }
        if ((Math.abs(b_2.pos.x) > add(Config.Court.halfWidth, 0.1))) {
          return ["x3", b_2.pos, first];
        }
      }
    }
    return ["in", b_2.pos, first];
  }
  Shots_2.outcome = outcome;
  let FINISH = { "x4": { "x": [0, 0.75], "depth": [2, 3], "top": [150, 300] }, "x3": { "x": [0.86, 0.97], "depth": [3, 4.5, 6], "top": [220] }, "kick": { "x": [0, 0.3], "depth": [6, 4], "top": [200, 300] } };
  let GOAL = { "x4": "x4", "x3": "x3", "kick": "back" };
  Shots_2.finish = function (name_, from_4, aimX, speed_2) {
    let f = get(FINISH, name_);
    let side_4 = ((from_4.z > 0) ? 1 : (-1)), across = ((aimX < 0) ? (-1) : 1);
    for (let $t33 = f.top, $k33 = listy($t33) ? null : keysOf($t33), $n33 = ($k33 || $t33).length, $i33 = 0; $i33 < $n33; $i33++) { const __5 = $k33 ? $k33[$i33] : $i33 + 1, top_3 = $k33 ? $t33[$k33[$i33]] : $t33[$i33];
      for (let $t34 = f.depth, $k34 = listy($t34) ? null : keysOf($t34), $n34 = ($k34 || $t34).length, $i34 = 0; $i34 < $n34; $i34++) { const __6 = $k34 ? $k34[$i34] : $i34 + 1, depth_2 = $k34 ? $t34[$k34[$i34]] : $t34[$i34];
        for (let $t35 = f.x, $k35 = listy($t35) ? null : keysOf($t35), $n35 = ($k35 || $t35).length, $i35 = 0; $i35 < $n35; $i35++) { const __7 = $k35 ? $k35[$i35] : $i35 + 1, x = $k35 ? $t35[$k35[$i35]] : $t35[$i35];
          let s = Shots_2.solve(from_4, V(mul(mul(mul(across, x), 4.6), side_4), 0, mul(neg(depth_2), side_4)), speed_2, top_3, 0, 0.03);
          if (truthy(s.ok)) {
            let what = outcome(from_4, s.vel, s.spin)[0];
            if (same(what, get(GOAL, name_))) {
              return s;
            }
          }
        }
      }
    }
    return undefined;
  };
  Shots_2.contrapared = function (from_5, target_2, speed_3) {
    let side_5 = ((from_5.z > 0) ? 1 : (-1));
    for (let $t36 = [6.2, 7.4, 5, 8.4], $k36 = listy($t36) ? null : keysOf($t36), $n36 = ($k36 || $t36).length, $i36 = 0; $i36 < $n36; $i36++) { const __8 = $k36 ? $k36[$i36] : $i36 + 1, lift = $k36 ? $t36[$k36[$i36]] : $t36[$i36];
      let h_2 = speed_3, drift = 0;
      for (let __9 = 1, $e37 = 12; __9 <= $e37; __9 += 1) {
        let vel_3 = V(drift, lift, mul(h_2, side_5));
        let b_3 = BallSim.new(from_5, vel_3, L.zero), crossed = (-1), hit = "", land_2 = from_5;
        for (let __10 = 1, $e38 = 400; __10 <= $e38; __10 += 1) {
          let hits_2 = [];
          BallSim.step(b_3, div(1, 120), hits_2);
          if (((crossed < 0) && (mul(b_3.pos.z, side_5) < 0))) {
            crossed = sub(sub(b_3.pos.y, R), Court.netHeight(b_3.pos.x));
          }
          for (let $t39 = hits_2, $k39 = listy($t39) ? null : keysOf($t39), $n39 = ($k39 || $t39).length, $i39 = 0; $i39 < $n39; $i39++) { const __11 = $k39 ? $k39[$i39] : $i39 + 1, c_2 = $k39 ? $t39[$k39[$i39]] : $t39[$i39];
            hit = (str(hit) + str((str(c_2.surface) + str(" "))));
            land_2 = c_2.pos;
          }
          if (truthy((truthy(L.t = (truthy(L.t = (truthy(L.t = L.string_find(hit, "turf")) ? L.t : L.string_find(hit, "mesh"))) ? L.t : L.string_find(hit, "floor"))) ? L.t : L.string_find(hit, "net")))) {
            break;
          }
        }
        let gap_2 = sub(mul(land_2.z, side_5), mul(target_2.z, side_5));
        if (((((hit === "glass turf ") && (Math.abs(gap_2) < 1.2)) && (Math.abs(sub(land_2.x, target_2.x)) < 1.2)) && (crossed > 0.1))) {
          return { "vel": vel_3, "spin": L.zero, "clear": crossed, "time": 1, "ok": true };
        }
        h_2 = L.math_clamp(add(h_2, L.math_clamp(mul(gap_2, 0.7), (-2), 2)), 3, 24);
        drift = add(drift, L.math_clamp(mul((sub(target_2.x, land_2.x)), 0.45), (-2.5), 2.5));
      }
    }
    return undefined;
  };
  Shots_2.build = function (name__2, from_6, side_6, aimX_2, aimZ, charge, hand, power, spinning) {
    let k_3 = get(Shots_2.kinds, name__2);
    let speed_4 = mul((add(k_3.soft, mul((sub(k_3.hard, k_3.soft)), charge))), power);
    if ((((name__2 === "x3") || (name__2 === "x4")) || (name__2 === "kick"))) {
      let s_2 = Shots_2.finish(name__2, from_6, aimX_2, speed_4);
      if (truthy(s_2)) {
        return s_2;
      }
      k_3 = Shots_2.kinds.smash;
    }
    let spread = ((k_3.depth < 4) ? 1 : ((k_3.depth > 7.7) ? 2.4 : 4));
    let depth_3 = L.math_clamp(add(k_3.depth, mul((sub(aimZ, 0.5)), spread)), 1.4, 9.2);
    let target_3 = V(mul(mul(aimX_2, 4.3), side_6), 0, mul(neg(depth_3), side_6));
    if ((name__2 === "contrapared")) {
      let s_3 = Shots_2.contrapared(from_6, target_3, speed_4);
      if (truthy(s_3)) {
        return s_3;
      }
      return { "vel": V(0, 5.5, mul(9, side_6)), "spin": L.zero, "clear": 0, "time": 0, "ok": false };
    }
    let top_4 = mul(k_3.top, spinning), turn = mul(mul(k_3.side, spinning), hand);
    if ((name__2 === "recovery")) {
      let h_3 = 9;
      for (let __12 = 1, $e40 = 9; __12 <= $e40; __12 += 1) {
        let s_4 = Shots_2.solve(from_6, V(mul(mul(aimX_2, 3), side_6), 0, mul(neg(depth_3), side_6)), h_3, 0, 0, 0.3);
        if (truthy(s_4.ok)) {
          let what_2 = outcome(from_6, s_4.vel, s_4.spin)[0];
          if ((what_2 !== "bad")) {
            return s_4;
          }
        }
        h_3 = mul(h_3, 0.88);
      }
    }
    return Shots_2.solve(from_6, target_3, speed_4, top_4, turn, k_3.clear);
  };
  Shots_2.miss = function (vel_4, kind_2, timing, stretch, charge_2, hand_2, assist) {
    let cost = mul(mul((add(0.5, kind_2.risk)), (add(0.7, mul(0.6, charge_2)))), assist);
    let yaw = mul(mul(mul(mul(L.math_rad(9), timing), Math.abs(timing)), cost), hand_2);
    let pitch = mul(mul(L.math_rad(5), (add(mul(pow(Math.abs(timing), 2), neg(Math.sign(timing))), mul(mul(stretch, stretch), 0.8)))), cost);
    let pace = sub(sub(1, mul(mul(0.25, stretch), stretch)), mul(mul(0.15, timing), timing));
    let c_3 = Math.cos(yaw), s_5 = Math.sin(yaw);
    let v = V(add(mul(vel_4.x, c_3), mul(vel_4.z, s_5)), vel_4.y, add(mul(neg(vel_4.x), s_5), mul(vel_4.z, c_3)));
    let flat_2 = Math.sqrt(add(mul(v.x, v.x), mul(v.z, v.z)));
    let angle = add(Math.atan2(v.y, flat_2), pitch);
    let size = mul(L.vector_magnitude(v), pace);
    let k_4 = div(mul(size, Math.cos(angle)), Math.max(flat_2, 0.001));
    return V(mul(v.x, k_4), mul(size, Math.sin(angle)), mul(v.z, k_4));
  };
  return Shots_2;
})();

export const Swing = (() => {
  let P = Config.Player, C = Config.Court;
  let Swing_2 = [];
  Swing_2.fresh = function () {
    return { "bounces": 0, "since": 9, "back": false, "side": false, "short": false };
  };
  Swing_2.copy = function (f) {
    return { "bounces": f.bounces, "since": f.since, "back": f.back, "side": f.side, "short": f.short };
  };
  Swing_2.note = function (f_2, c) {
    if ((c.name === "Ground")) {
      f_2.bounces = add(f_2.bounces, 1);
      f_2.since = 0;
      { const $r = [false, false]; f_2.back = $r[0]; f_2.side = $r[1]; }
      if ((f_2.bounces === 1)) {
        f_2.short = (Math.abs(c.pos.z) < 3);
      }
    } else if (((c.surface === "glass") || (c.surface === "mesh"))) {
      if ((Math.abs(c.normal.z) > 0.5)) {
        f_2.back = true;
      } else {
        f_2.side = true;
      }
    }
  };
  Swing_2.sideOf = function (ballX, playerX, facing, hand) {
    return mul(mul((sub(ballX, playerX)), facing), hand);
  };
  Swing_2.distance = function (pos, player) {
    let x = sub(pos.x, player.x), z = sub(pos.z, player.z);
    return Math.sqrt(add(mul(x, x), mul(z, z)));
  };
  Swing_2.comfort = function (pos_2, player_2, facing_2) {
    let d = Swing_2.distance(pos_2, player_2), ahead = mul((sub(player_2.z, pos_2.z)), facing_2);
    if ((pos_2.y > P.overhead)) {
      return add(add(mul(Math.abs(sub(d, P.overheadSide)), 0.8), mul(Math.abs(sub(pos_2.y, 2.45)), 0.35)), mul(Math.max(0, neg(ahead)), 0.5));
    }
    return add(add(Math.abs(sub(d, P.idealSide)), mul(Math.abs(sub(pos_2.y, 0.95)), 0.35)), mul(Math.max(0, sub(0.15, ahead)), 0.6));
  };
  Swing_2.plan = function (ball, player_3, facing_3, flight, waitForBounce, reach, window) {
    let best = undefined, bestCost = Infinity;
    let f_3 = Swing_2.copy(flight);
    function consider(b, t) {
      if (truthy(((f_3.bounces > 1) || ((truthy(L.t = waitForBounce) ? (f_3.bounces === 0) : L.t))))) {
        return;
      }
      let over = (mul(b.pos.z, facing_3) < 0.05);
      if (truthy((truthy(L.t = over) ? !((((f_3.bounces === 1) && (mul(b.pos.z, facing_3) > (-0.7))))) : L.t))) {
        return;
      }
      let d_2 = Swing_2.distance(b.pos, player_3);
      if (((d_2 > mul(P.reach, reach)) || (b.pos.y > P.reachHigh))) {
        return;
      }
      let cost = add(add(Swing_2.comfort(b.pos, player_3, facing_3), mul(t, 0.15)), ((((f_3.bounces === 0) && (mul(player_3.z, facing_3) > 6)) ? 0.6 : 0)));
      if ((cost < bestCost)) {
        bestCost = cost;
        let ideal = ((b.pos.y > P.overhead) ? P.overheadSide : P.idealSide);
        best = { "time": t, "ball": BallSim.clone(b), "timing": 0, "stretch": L.math_clamp(div((sub(Math.abs(sub(d_2, ideal)), 0.3)), 0.35), 0, 1), "side": 0, "bounced": (f_3.bounces > 0), "sinceBounce": f_3.since, "back": f_3.back, "sideWall": f_3.side, "short": f_3.short, "behind": mul((sub(b.pos.z, player_3.z)), facing_3) };
      }
    }
    consider(ball, 0);
    BallSim.predict(ball, P.planAhead, function (b_2, t_2, hits) {
      f_3.since = add(f_3.since, BallSim.STEP);
      for (let $t41 = hits, $k41 = listy($t41) ? null : keysOf($t41), $n41 = ($k41 || $t41).length, $i41 = 0; $i41 < $n41; $i41++) { const _ = $k41 ? $k41[$i41] : $i41 + 1, h = $k41 ? $t41[$k41[$i41]] : $t41[$i41];
        Swing_2.note(f_3, h);
      }
      consider(b_2, t_2);
      return (f_3.bounces > 1);
    });
    if (truthy(best)) {
      best.timing = L.math_clamp(div((sub(best.time, P.swingLead)), (mul(P.swingWindow, window))), (-1), 1);
    }
    return best;
  };
  Swing_2.meet = function (ball_2, player_4, facing_4, flight_2, hand_2, mode) {
    let at = undefined, when = 0, bestCost_2 = Infinity;
    let f_4 = Swing_2.copy(flight_2);
    BallSim.predict(ball_2, 4.5, function (b_3, t_3, hits_2) {
      for (let $t42 = hits_2, $k42 = listy($t42) ? null : keysOf($t42), $n42 = ($k42 || $t42).length, $i42 = 0; $i42 < $n42; $i42++) { const __2 = $k42 ? $k42[$i42] : $i42 + 1, h_2 = $k42 ? $t42[$k42[$i42]] : $t42[$i42];
        Swing_2.note(f_4, h_2);
      }
      f_4.since = add(f_4.since, div(1, 120));
      let y = b_3.pos.y, z_2 = mul(b_3.pos.z, facing_4), high = (b_3.pos.y > P.overhead);
      let fine = ((((z_2 > 0.5) && (z_2 < add(C.halfLength, 0.3))) && (y > 0.35)) && (Math.abs(b_3.pos.x) < C.halfWidth));
      if ((mode === "volley")) {
        fine = (truthy(L.t = (truthy(L.t = (truthy(L.t = fine) ? (f_4.bounces === 0) : L.t)) ? (z_2 < 4) : L.t)) ? !truthy(high) : L.t);
      } else if ((mode === "air")) {
        fine = (truthy(L.t = (truthy(L.t = (truthy(L.t = (truthy(L.t = (truthy(L.t = fine) ? (f_4.bounces === 0) : L.t)) ? (z_2 < 5.6) : L.t)) ? (y > 2.1) : L.t)) ? (y < 2.7) : L.t)) ? (b_3.vel.y < 0) : L.t);
      } else if ((mode === "glass")) {
        fine = (truthy(L.t = (truthy(L.t = (truthy(L.t = fine) ? (f_4.bounces === 1) : L.t)) ? ((truthy(L.t = f_4.back) ? L.t : f_4.side)) : L.t)) ? (y < 1.5) : L.t);
      } else if ((mode === "high")) {
        fine = (truthy(L.t = (truthy(L.t = (truthy(L.t = (truthy(L.t = fine) ? (f_4.bounces === 1) : L.t)) ? f_4.back : L.t)) ? (y > 1.3) : L.t)) ? !truthy(high) : L.t);
      } else if ((mode === "behind")) {
        fine = (truthy(L.t = (truthy(L.t = (truthy(L.t = (truthy(L.t = fine) ? (f_4.bounces === 1) : L.t)) ? (z_2 > 8.1) : L.t)) ? (mul(neg(b_3.vel.z), facing_4) < 2) : L.t)) ? (y < 1.5) : L.t);
      } else {
        fine = (truthy(L.t = (truthy(L.t = fine) ? (f_4.bounces === 1) : L.t)) ? (y < 1.5) : L.t);
      }
      if (truthy(fine)) {
        let gap = (truthy(high) ? P.overheadSide : P.idealSide);
        let spot = V(sub(b_3.pos.x, mul(mul(gap, facing_4), hand_2)), 0, add(b_3.pos.z, mul((((mode === "behind") ? (-0.4) : 0.25)), facing_4)));
        if ((mul(spot.z, facing_4) < sub(C.halfLength, 0.3))) {
          let late = Math.max(0, sub(div(Swing_2.distance(spot, player_4), P.speed), t_3));
          let cost_2 = add(add(((truthy(high) ? add(Math.abs(sub(y, 2.45)), 0.25) : ((mode === "high") ? Math.abs(sub(y, 1.5)) : Math.abs(sub(y, 0.9))))), mul(late, 6)), mul(t_3, 0.05));
          if ((cost_2 < bestCost_2)) {
            { const $r = [cost_2, spot, t_3]; bestCost_2 = $r[0]; at = $r[1]; when = $r[2]; }
          }
        }
      }
      return (f_4.bounces > 1);
    }, div(1, 120));
    return [at, when];
  };
  return Swing_2;
})();

export const Match = (() => {
  let STEP = BallSim.STEP;
  let C = Config.Court, P = Config.Player;
  let Match_2 = [];
  function emit(m, kind, data) {
    let e = (truthy(L.t = data) ? L.t : []);
    e.kind = kind;
    m.events.push(e);
  }
  Match_2.random = function (m_2) {
    m_2.seed = mod((mul(m_2.seed, 48271)), 2147483647);
    return div(m_2.seed, 2147483647);
  };
  Match_2.seat = function (id, options) {
    let o = (truthy(L.t = options) ? L.t : []);
    return { "id": id, "pair": ((id <= 2) ? 1 : 2), "left": (mod(id, 2) === 1), "pos": V(0, 0, 0), "goal": undefined, "run": 0, "hand": (truthy(L.t = o.hand) ? L.t : 1), "human": (o.human === true), "assisted": (o.assisted !== false), "name": (truthy(L.t = o.name) ? L.t : ""), "style": (truthy(L.t = o.style) ? L.t : "patient"), "level": (truthy(L.t = o.level) ? L.t : 2), "feel": (truthy(L.t = o.feel) ? L.t : { "power": 1, "error": 1, "spin": 1, "window": 1, "reach": 1 }), "look": o.look, "hit": undefined, "busy": 0, "brain": [], "push": false, "stats": { "hits": 0, "winners": 0, "errors": 0, "aces": 0, "faults": 0, "best": 0, "glass": 0, "kinds": [] } };
  };
  Match_2.new = function (o_2) {
    let m_3 = { "seats": o_2.seats, "score": Score.new((truthy(L.t = o_2.format) ? L.t : "tiebreak"), (truthy(L.t = o_2.deuce) ? L.t : "star"), (truthy(L.t = o_2.first) ? L.t : 1)), "drill": (o_2.drill === true), "outside": (o_2.outside !== false), "strict": (o_2.strict === true), "pace": (truthy(L.t = o_2.pace) ? L.t : 1), "grace": Math.floor(div(((truthy(L.t = o_2.grace) ? L.t : 0)), STEP)), "seed": (truthy(L.t = o_2.seed) ? L.t : 1234567), "events": [], "stage": "idle", "wait": 0, "attempt": 1, "ref": undefined, "ball": undefined, "last": undefined, "flight": Swing.fresh(), "launch": undefined, "launches": 0, "tick": 0, "acc": 0, "replays": (o_2.replays === true), "quiet": 0, "verdict": undefined, "shots": 0, "longest": 0, "points": 0, "path": undefined, "hitter": undefined };
    return m_3;
  };
  Match_2.sideOf = function (m_4, pair) {
    let one = (truthy(m_4.score.flipped) ? (-1) : 1);
    return ((pair === 1) ? one : neg(one));
  };
  Match_2.find = function (m_5, id_2) {
    for (let $t43 = m_5.seats, $k43 = listy($t43) ? null : keysOf($t43), $n43 = ($k43 || $t43).length, $i43 = 0; $i43 < $n43; $i43++) { const _ = $k43 ? $k43[$i43] : $i43 + 1, s = $k43 ? $t43[$k43[$i43]] : $t43[$i43];
      if (same(s.id, id_2)) {
        return s;
      }
    }
    return undefined;
  };
  Match_2.home = function (m_6, s_2, z) {
    let side = Match_2.sideOf(m_6, s_2.pair);
    return V(mul(mul(((truthy(s_2.left) ? (-1) : 1)), side), 2.4), 0, mul(z, side));
  };
  Match_2.place = function (m_7) {
    let server = Score.server(m_7.score), receiver = Score.receiver(m_7.score), right = Score.fromRight(m_7.score);
    for (let $t44 = m_7.seats, $k44 = listy($t44) ? null : keysOf($t44), $n44 = ($k44 || $t44).length, $i44 = 0; $i44 < $n44; $i44++) { const __2 = $k44 ? $k44[$i44] : $i44 + 1, s_3 = $k44 ? $t44[$k44[$i44]] : $t44[$i44];
      let side_2 = Match_2.sideOf(m_7, s_3.pair);
      if (same(s_3.id, server)) {
        s_3.pos = V(mul(mul(((truthy(right) ? 1 : (-1))), side_2), 1.6), 0, mul(side_2, (add(C.serviceLine, 0.55))));
      } else if (same(s_3.pair, (((server <= 2) ? 1 : 2)))) {
        s_3.pos = Match_2.home(m_7, s_3, 2.6);
      } else if (same(s_3.id, receiver)) {
        s_3.pos = V(mul(mul(((truthy(right) ? 1 : (-1))), side_2), 2.9), 0, mul(side_2, 8.1));
      } else {
        s_3.pos = Match_2.home(m_7, s_3, 6.4);
      }
      { const $r = [undefined, undefined, 0, []]; s_3.goal = $r[0]; s_3.hit = $r[1]; s_3.busy = $r[2]; s_3.brain = $r[3]; }
      s_3.push = same(s_3.pair, (((server <= 2) ? 1 : 2)));
    }
    { const $r = ["ready", 0, undefined, undefined, undefined, undefined, undefined, 0, undefined]; m_7.stage = $r[0]; m_7.wait = $r[1]; m_7.ball = $r[2]; m_7.ref = $r[3]; m_7.verdict = $r[4]; m_7.path = $r[5]; m_7.launch = $r[6]; m_7.shots = $r[7]; m_7.hitter = $r[8]; }
    emit(m_7, "place", { "server": server, "receiver": receiver, "right": right, "attempt": m_7.attempt });
  };
  Match_2.start = function (m_8) {
    emit(m_8, "start");
    Match_2.place(m_8);
  };
  Match_2.fly = function (m_9, by, name_, pos, vel, spin, late) {
    m_9.launches = add(m_9.launches, 1);
    m_9.ball = BallSim.new(pos, vel, spin);
    { const $r = [pos, 0, undefined]; m_9.last = $r[0]; m_9.tick = $r[1]; m_9.path = $r[2]; }
    m_9.flight = Swing.fresh();
    m_9.launch = { "id": m_9.launches, "by": by, "name": name_, "pos": pos, "vel": vel, "spin": spin, "ref": (truthy(m_9.ref) ? Referee.copy(m_9.ref) : undefined) };
    for (let $t45 = m_9.seats, $k45 = listy($t45) ? null : keysOf($t45), $n45 = ($k45 || $t45).length, $i45 = 0; $i45 < $n45; $i45++) { const __3 = $k45 ? $k45[$i45] : $i45 + 1, s_4 = $k45 ? $t45[$k45[$i45]] : $t45[$i45];
      s_4.hit = undefined;
    }
    emit(m_9, "launch", { "id": m_9.launches, "by": by, "name": name_, "pos": pos, "vel": vel, "spin": spin, "late": late });
  };
  function finish(m_10) {
    let v = m_10.verdict;
    m_10.verdict = undefined;
    m_10.stage = "dead";
    for (let $t46 = m_10.seats, $k46 = listy($t46) ? null : keysOf($t46), $n46 = ($k46 || $t46).length, $i46 = 0; $i46 < $n46; $i46++) { const __4 = $k46 ? $k46[$i46] : $i46 + 1, s_5 = $k46 ? $t46[$k46[$i46]] : $t46[$i46];
      s_5.hit = undefined;
    }
    m_10.longest = Math.max(m_10.longest, m_10.shots);
    if (truthy(m_10.drill)) {
      m_10.wait = 1.4;
      emit(m_10, "verdict", { "what": v.kind, "side": v.winner, "reason": v.reason, "shots": m_10.shots });
      return;
    }
    if ((v.kind === "let")) {
      m_10.wait = 1.3;
      emit(m_10, "let", { "reason": v.reason });
      return;
    }
    let last = (truthy(m_10.hitter) ? Match_2.find(m_10, m_10.hitter) : undefined);
    if ((v.kind === "fault")) {
      if (truthy(last)) {
        last.stats.faults = add(last.stats.faults, 1);
      }
      if ((m_10.attempt === 1)) {
        { const $r = [2, 1.3]; m_10.attempt = $r[0]; m_10.wait = $r[1]; }
        emit(m_10, "fault", { "reason": v.reason, "second": true });
        return;
      }
      emit(m_10, "fault", { "reason": v.reason, "second": false });
      v = { "kind": "point", "winner": neg(Match_2.sideOf(m_10, ((Score.server(m_10.score) <= 2) ? 1 : 2))), "reason": "doubleFault" };
    }
    let pair_2 = (same(Match_2.sideOf(m_10, 1), v.winner) ? 1 : 2);
    let won = false;
    if (truthy(last)) {
      won = same(last.pair, pair_2);
      if (truthy(won)) {
        last.stats.winners = add(last.stats.winners, 1);
      } else {
        last.stats.errors = add(last.stats.errors, 1);
      }
      if ((v.reason === "ace")) {
        last.stats.aces = add(last.stats.aces, 1);
      }
    }
    m_10.points = add(m_10.points, 1);
    m_10.attempt = 1;
    let changes = Score.point(m_10.score, pair_2);
    let name__2 = (truthy(m_10.launch) ? m_10.launch.name : "");
    m_10.quiet = add(m_10.quiet, 1);
    let again = (truthy(L.t = m_10.replays) ? Cinema.great(name__2, m_10.shots, won, m_10.quiet) : L.t);
    if (truthy(again)) {
      m_10.quiet = 0;
    }
    emit(m_10, "point", { "pair": pair_2, "reason": v.reason, "by": m_10.hitter, "winner": won, "shots": m_10.shots, "name": name__2, "replay": again });
    m_10.wait = 2.3;
    for (let $t47 = changes, $k47 = listy($t47) ? null : keysOf($t47), $n47 = ($k47 || $t47).length, $i47 = 0; $i47 < $n47; $i47++) { const __5 = $k47 ? $k47[$i47] : $i47 + 1, c = $k47 ? $t47[$k47[$i47]] : $t47[$i47];
      if ((c.kind !== "point")) {
        emit(m_10, c.kind, { "pair": c.pair });
      }
      if (((c.kind === "ends") || (c.kind === "game"))) {
        m_10.wait = 3;
      }
      if ((c.kind === "match")) {
        { const $r = ["over", 0]; m_10.stage = $r[0]; m_10.wait = $r[1]; }
      }
    }
    if (truthy((truthy(L.t = again) ? (m_10.stage !== "over") : L.t))) {
      m_10.wait = Math.max(m_10.wait, add(add(Cinema.HOLD, Cinema.REPLAY), 0.4));
    }
  }
  function rule(m_11, v_2) {
    if (truthy((!truthy(v_2) || m_11.verdict))) {
      return;
    }
    m_11.verdict = { "kind": v_2.kind, "winner": v_2.winner, "reason": v_2.reason, "tick": m_11.tick };
    if ((m_11.grace === 0)) {
      finish(m_11);
    }
  }
  Match_2.rule = rule;
  Match_2.choose = function (m_12, id_3, right_2) {
    let s_6 = Match_2.find(m_12, id_3);
    if ((((m_12.stage !== "choose") || !truthy(s_6)) || same(s_6.pair, (((Score.server(m_12.score) <= 2) ? 1 : 2))))) {
      return;
    }
    Score.choose(m_12.score, right_2);
    Match_2.place(m_12);
  };
  Match_2.press = function (m_13, id_4) {
    if (((m_13.stage !== "ready") || !same(Score.server(m_13.score), id_4))) {
      return false;
    }
    let s_7 = Match_2.find(m_13, id_4);
    if (!truthy(s_7)) {
      return false;
    }
    let side_3 = Match_2.sideOf(m_13, s_7.pair);
    m_13.stage = "drop";
    Match_2.fly(m_13, id_4, "drop", V(add(s_7.pos.x, mul(mul(0.45, side_3), s_7.hand)), 1.05, add(s_7.pos.z, mul(0.05, side_3))), V(0, (-1.2), 0), L.zero, 0);
    return true;
  };
  function clampOrder(o_3) {
    function n(v_3, lo, hi) {
      return (((L.type(v_3) === "number") && same(v_3, v_3)) ? L.math_clamp(v_3, lo, hi) : div((add(lo, hi)), 2));
    }
    return { "charge": n(o_3.charge, 0, 1), "aimX": n(o_3.aimX, (-1), 1), "aimZ": n(o_3.aimZ, 0, 1), "lob": (o_3.lob === true), "touch": (o_3.touch === true) };
  }
  Match_2.shot = function (s_8, side_4, order, plan, serving) {
    let at = plan.ball.pos, facing = side_4;
    let across = Swing.sideOf(at.x, s_8.pos.x, facing, s_8.hand);
    let name__3 = Shots.choose({ "height": at.y, "bounced": plan.bounced, "sinceBounce": plan.sinceBounce, "side": across, "netDistance": mul(s_8.pos.z, side_4), "back": plan.back, "sideWall": plan.sideWall, "behind": plan.behind, "forward": mul(neg(plan.ball.vel.z), side_4), "depth": mul(at.z, side_4), "outside": Walk.isOut(s_8.pos), "wantLob": order.lob, "wantTouch": order.touch, "isReturn": serving, "charge": order.charge, "aimX": order.aimX, "aimZ": order.aimZ, "speed": L.vector_magnitude(plan.ball.vel), "short": plan.short });
    let go = Shots.build(name__3, at, side_4, order.aimX, order.aimZ, order.charge, s_8.hand, mul(s_8.feel.power, ((truthy(s_8.human) ? 1 : get(Brain.levels, s_8.level).power))), s_8.feel.spin);
    let forgiving = mul(((truthy((truthy(L.t = s_8.human) ? s_8.assisted : L.t)) ? 0.45 : 1)), s_8.feel.error);
    let vel_2 = Shots.miss(go.vel, get(Shots.kinds, name__3), plan.timing, plan.stretch, order.charge, mul(s_8.hand, (((across >= 0) ? 1 : (-1)))), forgiving);
    return { "name": name__3, "pos": at, "vel": vel_2, "spin": go.spin, "timing": plan.timing, "stretch": plan.stretch, "side": across, "ok": go.ok };
  };
  Match_2.serveShot = function (s_9, side_5, right_3, order_2, ball) {
    let name__4 = (truthy(order_2.touch) ? "serveSlice" : "serveFlat");
    let k = get(Shots.kinds, name__4);
    let box = mul(((truthy(right_3) ? (-1) : 1)), side_5);
    let wide = L.math_clamp(add(0.5, mul(mul(mul(order_2.aimX, side_5), box), 0.5)), 0, 1);
    let target = V(mul(box, (add(0.6, mul(3.8, wide)))), 0, mul(neg(side_5), L.math_clamp(add(k.depth, mul((sub(order_2.aimZ, 0.5)), 1.6)), 3.5, 6.5)));
    let charge = (truthy((truthy(L.t = s_9.human) ? s_9.assisted : L.t)) ? add(0.3, mul(order_2.charge, 0.4)) : order_2.charge);
    let go_2 = Shots.solve(ball.pos, target, mul((add(k.soft, mul((sub(k.hard, k.soft)), charge))), s_9.feel.power), mul(k.top, s_9.feel.spin), mul(mul(k.side, s_9.hand), s_9.feel.spin), k.clear);
    let timing = L.math_clamp(div(ball.vel.y, 3.2), (-1), 1);
    let forgiving_2 = mul(((truthy((truthy(L.t = s_9.human) ? s_9.assisted : L.t)) ? 0.4 : 0.9)), s_9.feel.error);
    return { "name": name__4, "pos": ball.pos, "vel": Shots.miss(go_2.vel, k, timing, 0, mul(charge, 0.6), s_9.hand, forgiving_2), "spin": go_2.spin, "timing": timing, "stretch": 0, "side": 1, "ok": true };
  };
  Match_2.replay = function (launch, ticks) {
    let b = BallSim.new(launch.pos, launch.vel, launch.spin), f = Swing.fresh();
    let ref = (truthy(launch.ref) ? Referee.copy(launch.ref) : undefined);
    let over = false;
    for (let __6 = 1, $e48 = ticks; __6 <= $e48; __6 += 1) {
      let hits = [];
      BallSim.step(b, STEP, hits);
      f.since = add(f.since, STEP);
      for (let $t49 = hits, $k49 = listy($t49) ? null : keysOf($t49), $n49 = ($k49 || $t49).length, $i49 = 0; $i49 < $n49; $i49++) { const __7 = $k49 ? $k49[$i49] : $i49 + 1, c_2 = $k49 ? $t49[$k49[$i49]] : $t49[$i49];
        Swing.note(f, c_2);
        if (truthy((truthy(L.t = ref) ? Referee.ball(ref, c_2) : L.t))) {
          over = true;
        }
      }
    }
    return [b, f, ref, over];
  };
  function connect(m_14, s_10, h, late_2) {
    let side_6 = Match_2.sideOf(m_14, s_10.pair);
    if (truthy(h.serve)) {
      let right_4 = Score.fromRight(m_14.score);
      if (truthy(h.wrong)) {
        if (truthy((truthy(L.t = s_10.human) ? s_10.assisted : L.t))) {
          { const $r = ["ready", undefined, undefined]; m_14.stage = $r[0]; m_14.ball = $r[1]; m_14.launch = $r[2]; }
          emit(m_14, "again", { "reason": h.wrong });
        } else {
          m_14.hitter = s_10.id;
          m_14.ref = Referee.serve(side_6, right_4, m_14.outside);
          rule(m_14, { "kind": "fault", "winner": 0, "reason": h.wrong });
        }
        return;
      }
      m_14.ref = Referee.serve(side_6, right_4, m_14.outside);
      m_14.stage = "live";
    } else {
      let receiver_2 = (truthy(L.t = m_14.drill) ? L.t : same(Score.receiver(m_14.score), s_10.id));
      let v_4 = Referee.racket(m_14.ref, side_6, h.shot.pos, receiver_2, Walk.isOut(s_10.pos));
      if (truthy(v_4)) {
        return rule(m_14, v_4);
      }
    }
    m_14.shots = add(m_14.shots, 1);
    m_14.hitter = s_10.id;
    s_10.busy = 0.35;
    let k_2 = s_10.stats;
    k_2.hits = add(k_2.hits, 1);
    put(k_2.kinds, h.shot.name, add(((truthy(L.t = get(k_2.kinds, h.shot.name)) ? L.t : 0)), 1));
    if (truthy(h.glass)) {
      k_2.glass = add(k_2.glass, 1);
    }
    let speed = L.vector_magnitude(h.shot.vel);
    k_2.best = Math.max(k_2.best, speed);
    Match_2.fly(m_14, s_10.id, h.shot.name, h.shot.pos, h.shot.vel, h.shot.spin, late_2);
    emit(m_14, "hit", { "by": s_10.id, "name": h.shot.name, "pos": h.shot.pos, "speed": speed, "timing": h.shot.timing, "stretch": h.shot.stretch, "side": h.shot.side, "shots": m_14.shots, "clean": h.shot.ok, "late": late_2, "launch": m_14.launches });
    Brain.launched(m_14, s_10, h.shot.name, Match_2);
  }
  Match_2.swing = function (m_15, id_5, wish, launch_2, tick) {
    let s_11 = Match_2.find(m_15, id_5);
    if (truthy((((!truthy(s_11) || !truthy(m_15.launch)) || (s_11.busy > 0)) || s_11.hit))) {
      return undefined;
    }
    if (truthy((truthy(L.t = launch_2) ? !same(launch_2, m_15.launch.id) : L.t))) {
      return undefined;
    }
    let side_7 = Match_2.sideOf(m_15, s_11.pair), order_3 = clampOrder(wish);
    let at_2 = L.math_clamp((truthy(L.t = tick) ? L.t : m_15.tick), sub(m_15.tick, m_15.grace), add(m_15.tick, 12));
    if ((at_2 < 0)) {
      at_2 = 0;
    }
    if ((m_15.stage === "drop")) {
      if (!same(Score.server(m_15.score), id_5)) {
        return undefined;
      }
      let right_5 = Score.fromRight(m_15.score);
      let contact = add(at_2, 12), best = 0, cost = Infinity;
      if (truthy((truthy(L.t = s_11.human) ? s_11.assisted : L.t))) {
        for (let t = add(at_2, 12), $e50 = add(at_2, 200); t <= $e50; t += 6) {
          let [b_2, f_2] = Match_2.replay(m_15.launch, t);
          if (((f_2.bounces === 1) && (Math.abs(b_2.vel.y) < cost))) {
            { const $r = [t, Math.abs(b_2.vel.y)]; best = $r[0]; cost = $r[1]; }
          }
          if ((f_2.bounces > 1)) {
            break;
          }
        }
        if (((best > 0) && (best > contact))) {
          contact = best;
        }
      }
      let [ball_2, flight] = Match_2.replay(m_15.launch, contact);
      let wrong = Referee.strikeServe(ball_2.pos, flight.bounces, s_11.pos, side_7, right_5, P.waist);
      if ((!truthy(wrong) && (Swing.distance(ball_2.pos, s_11.pos) > P.reach))) {
        wrong = "serveFar";
      }
      s_11.hit = { "tick": contact, "serve": true, "wrong": wrong, "shot": (truthy(wrong) ? undefined : Match_2.serveShot(s_11, side_7, right_5, order_3, ball_2)) };
      emit(m_15, "swing", { "by": id_5, "name": (truthy(order_3.touch) ? "serveSlice" : "serveFlat"), "time": mul((sub(contact, m_15.tick)), STEP), "pos": ball_2.pos, "side": 1, "launch": m_15.launch.id, "tick": contact, "shot": s_11.hit.shot });
      return s_11.hit;
    }
    if ((((m_15.stage !== "live") || !truthy(m_15.ref)) || same(m_15.ref.hitter, side_7))) {
      return undefined;
    }
    if (truthy((truthy(L.t = (truthy(L.t = (truthy(L.t = (truthy(L.t = m_15.ref.serving) ? !truthy(m_15.drill) : L.t)) ? s_11.human : L.t)) ? s_11.assisted : L.t)) ? !same(Score.receiver(m_15.score), id_5) : L.t))) {
      return undefined;
    }
    let [ball_3, flight_2, ref_2, over_2] = Match_2.replay(m_15.launch, at_2);
    if (truthy(over_2)) {
      return undefined;
    }
    let plan_2 = Swing.plan(ball_3, s_11.pos, side_7, flight_2, ref_2.serving, s_11.feel.reach, mul(s_11.feel.window, ((truthy((truthy(L.t = s_11.human) ? s_11.assisted : L.t)) ? 1.25 : 1))));
    if (!truthy(plan_2)) {
      s_11.busy = 0.45;
      emit(m_15, "whiff", { "by": id_5 });
      return undefined;
    }
    let h_2 = { "tick": add(at_2, Math.max(1, L.math_round(div(plan_2.time, STEP)))), "serve": false, "glass": (truthy(L.t = plan_2.back) ? L.t : plan_2.sideWall), "shot": Match_2.shot(s_11, side_7, order_3, plan_2, ref_2.serving) };
    s_11.hit = h_2;
    emit(m_15, "swing", { "by": id_5, "name": h_2.shot.name, "time": mul((sub(h_2.tick, m_15.tick)), STEP), "pos": h_2.shot.pos, "side": h_2.shot.side, "launch": m_15.launch.id, "tick": h_2.tick, "shot": h_2.shot });
    if ((h_2.tick <= m_15.tick)) {
      if (truthy((truthy(L.t = m_15.verdict) ? (m_15.verdict.tick <= h_2.tick) : L.t))) {
        return undefined;
      }
      m_15.verdict = undefined;
      let late_3 = sub(m_15.tick, h_2.tick);
      let [__8, f2, r2] = Match_2.replay(m_15.launch, h_2.tick);
      { const $r = [r2, f2]; m_15.ref = $r[0]; m_15.flight = $r[1]; }
      s_11.hit = undefined;
      connect(m_15, s_11, h_2, late_3);
      for (let __9 = 1, $e51 = late_3; __9 <= $e51; __9 += 1) {
        if (truthy((truthy(L.t = m_15.ball) ? (m_15.stage === "live") : L.t))) {
          Match_2.tickBall(m_15);
        }
      }
    }
    return h_2;
  };
  Match_2.feed = function (m_16, pos_2, vel_3, spin_2, side_8, serve, right_6) {
    m_16.ref = (truthy(serve) ? Referee.serve(side_8, right_6, m_16.outside) : Referee.rally(side_8, m_16.outside));
    { const $r = ["live", undefined, 0, undefined, 0]; m_16.stage = $r[0]; m_16.verdict = $r[1]; m_16.shots = $r[2]; m_16.hitter = $r[3]; m_16.wait = $r[4]; }
    Match_2.fly(m_16, 0, (truthy(serve) ? "serveFlat" : "feed"), pos_2, vel_3, spin_2, 0);
    Brain.launched(m_16, undefined, "feed", Match_2);
  };
  Match_2.tickBall = function (m_17) {
    m_17.last = m_17.ball.pos;
    let wasIn = ((Math.abs(m_17.last.x) < C.halfWidth) && (Math.abs(m_17.last.z) < C.halfLength));
    let hits_2 = [];
    BallSim.step(m_17.ball, STEP, hits_2);
    m_17.tick = add(m_17.tick, 1);
    m_17.flight.since = add(m_17.flight.since, STEP);
    for (let $t52 = hits_2, $k52 = listy($t52) ? null : keysOf($t52), $n52 = ($k52 || $t52).length, $i52 = 0; $i52 < $n52; $i52++) { const __10 = $k52 ? $k52[$i52] : $i52 + 1, c_3 = $k52 ? $t52[$k52[$i52]] : $t52[$i52];
      Swing.note(m_17.flight, c_3);
      emit(m_17, "touch", { "surface": c_3.surface, "name": c_3.name, "pos": c_3.pos, "normal": c_3.normal, "speed": c_3.speed });
      if (truthy(((m_17.stage === "live") && m_17.ref))) {
        rule(m_17, Referee.ball(m_17.ref, c_3));
      }
      if (!truthy(m_17.ball)) {
        return;
      }
    }
    let p = m_17.ball.pos;
    if (truthy((truthy(L.t = ((m_17.stage === "live") && wasIn)) ? (((Math.abs(p.x) > C.halfWidth) || (Math.abs(p.z) > C.halfLength))) : L.t))) {
      if ((m_17.ref.bounces > 0)) {
        emit(m_17, "leaves", { "pos": p });
      }
      rule(m_17, Referee.left(m_17.ref));
    }
    if (truthy((truthy(L.t = ((m_17.stage === "live") && m_17.strict)) ? !truthy(m_17.verdict) : L.t))) {
      for (let $t53 = m_17.seats, $k53 = listy($t53) ? null : keysOf($t53), $n53 = ($k53 || $t53).length, $i53 = 0; $i53 < $n53; $i53++) { const __11 = $k53 ? $k53[$i53] : $i53 + 1, s_12 = $k53 ? $t53[$k53[$i53]] : $t53[$i53];
        let side_9 = Match_2.sideOf(m_17, s_12.pair);
        let own = (same(s_12.id, m_17.hitter) && (m_17.tick < 70));
        let helped = (truthy(L.t = s_12.human) ? s_12.assisted : L.t);
        if (((((!truthy(own) && !truthy(helped)) && !truthy(s_12.hit)) && (p.y < 1.75)) && (Swing.distance(p, s_12.pos) < add(0.16, Config.Ball.radius)))) {
          rule(m_17, Referee.body(m_17.ref, side_9));
          break;
        }
      }
    }
    if (((m_17.stage === "drop") && (m_17.flight.bounces > 1))) {
      { const $r = ["ready", undefined, undefined]; m_17.stage = $r[0]; m_17.ball = $r[1]; m_17.launch = $r[2]; }
      for (let $t54 = m_17.seats, $k54 = listy($t54) ? null : keysOf($t54), $n54 = ($k54 || $t54).length, $i54 = 0; $i54 < $n54; $i54++) { const __12 = $k54 ? $k54[$i54] : $i54 + 1, s_13 = $k54 ? $t54[$k54[$i54]] : $t54[$i54];
        s_13.hit = undefined;
      }
      emit(m_17, "again", { "reason": "serveTwice" });
      return;
    }
    for (let $t55 = m_17.seats, $k55 = listy($t55) ? null : keysOf($t55), $n55 = ($k55 || $t55).length, $i55 = 0; $i55 < $n55; $i55++) { const __13 = $k55 ? $k55[$i55] : $i55 + 1, s_14 = $k55 ? $t55[$k55[$i55]] : $t55[$i55];
      if (truthy((truthy(L.t = s_14.hit) ? (m_17.tick >= s_14.hit.tick) : L.t))) {
        let h_3 = s_14.hit;
        s_14.hit = undefined;
        if (((((m_17.stage === "live") && !truthy(m_17.verdict))) || (m_17.stage === "drop"))) {
          connect(m_17, s_14, h_3, 0);
        }
        return;
      }
    }
    if (truthy((truthy(L.t = m_17.verdict) ? (m_17.tick >= add(m_17.verdict.tick, m_17.grace)) : L.t))) {
      finish(m_17);
    }
  };
  function next(m_18) {
    if (truthy(m_18.drill)) {
      { const $r = ["idle", undefined, undefined]; m_18.stage = $r[0]; m_18.ball = $r[1]; m_18.launch = $r[2]; }
      emit(m_18, "idle");
      return;
    }
    if (truthy((truthy(L.t = Score.deciding(m_18.score)) ? (m_18.score.right === undefined) : L.t))) {
      { const $r = ["choose", 6, undefined, undefined]; m_18.stage = $r[0]; m_18.wait = $r[1]; m_18.ball = $r[2]; m_18.launch = $r[3]; }
      let pair_3 = ((Score.server(m_18.score) <= 2) ? 2 : 1);
      let human = false;
      for (let $t56 = m_18.seats, $k56 = listy($t56) ? null : keysOf($t56), $n56 = ($k56 || $t56).length, $i56 = 0; $i56 < $n56; $i56++) { const __14 = $k56 ? $k56[$i56] : $i56 + 1, s_15 = $k56 ? $t56[$k56[$i56]] : $t56[$i56];
        if (truthy((same(s_15.pair, pair_3) && s_15.human))) {
          human = true;
        }
      }
      if (truthy(human)) {
        emit(m_18, "choose", { "pair": pair_3 });
        return;
      }
      m_18.wait = 0.01;
      return;
    }
    Match_2.place(m_18);
  }
  Match_2.step = function (m_19, dt) {
    if (((m_19.stage === "over") || (m_19.stage === "idle"))) {
      return;
    }
    if ((m_19.wait > 0)) {
      m_19.wait = sub(m_19.wait, dt);
      if ((m_19.wait <= 0)) {
        if ((m_19.stage === "choose")) {
          Score.choose(m_19.score, (Match_2.random(m_19) < 0.5));
          Match_2.place(m_19);
        } else {
          next(m_19);
        }
        return;
      }
    }
    for (let $t57 = m_19.seats, $k57 = listy($t57) ? null : keysOf($t57), $n57 = ($k57 || $t57).length, $i57 = 0; $i57 < $n57; $i57++) { const __15 = $k57 ? $k57[$i57] : $i57 + 1, s_16 = $k57 ? $t57[$k57[$i57]] : $t57[$i57];
      if ((s_16.busy > 0)) {
        s_16.busy = sub(s_16.busy, dt);
      }
      if (!truthy(s_16.human)) {
        Brain.think(m_19, s_16, dt, Match_2);
      }
    }
    if (truthy((truthy(L.t = (truthy(L.t = m_19.strict) ? (m_19.stage === "live") : L.t)) ? !truthy(m_19.verdict) : L.t))) {
      for (let $t58 = m_19.seats, $k58 = listy($t58) ? null : keysOf($t58), $n58 = ($k58 || $t58).length, $i58 = 0; $i58 < $n58; $i58++) { const __16 = $k58 ? $k58[$i58] : $i58 + 1, s_17 = $k58 ? $t58[$k58[$i58]] : $t58[$i58];
        if (truthy((truthy(L.t = (truthy(L.t = s_17.human) ? (Math.abs(s_17.pos.z) < 0.3) : L.t)) ? !truthy(Walk.isOut(s_17.pos)) : L.t))) {
          rule(m_19, Referee.netTouch(m_19.ref, Match_2.sideOf(m_19, s_17.pair)));
          break;
        }
      }
    }
    m_19.acc = Math.min(add(m_19.acc, mul(dt, m_19.pace)), 0.12);
    while ((m_19.acc >= STEP)) {
      m_19.acc = sub(m_19.acc, STEP);
      if (truthy(m_19.ball)) {
        Match_2.tickBall(m_19);
      }
    }
  };
  Match_2.seen = function (m_20) {
    if (!truthy(m_20.ball)) {
      return undefined;
    }
    return add(m_20.last, mul((sub(m_20.ball.pos, m_20.last)), (div(m_20.acc, STEP))));
  };
  Match_2.drain = function (m_21) {
    let e_2 = m_21.events;
    m_21.events = [];
    return e_2;
  };
  return Match_2;
})();

export const Coach = (() => {
  let v = V;
  let Coach_2 = [];
  let MODES = { "back": "glass", "side": "glass", "corner": "glass", "bajada": "high", "contrapared": "behind", "volley": "volley", "dropvolley": "volley", "reflex": "volley" };
  function say(c, kind, data) {
    let e = (truthy(L.t = data) ? L.t : []);
    e.kind = kind;
    c.events.push(e);
  }
  Coach_2.new = function (seat, seed) {
    return { "seat": seat, "seed": seed, "events": [], "m": undefined, "drill": Drills.list[0], "state": "off", "ball": 0, "points": 0, "streak": 0, "best": 0, "misses": 0, "timer": 0, "hidden": false, "ghost": undefined, "good": 0, "pace": 1, "order": [], "question": undefined, "clock": 0, "sum": 0, "judged": false };
  };
  function random(c_2) {
    return Match.random(c_2.m);
  }
  function bot(id, x, z, side) {
    let s = Match.seat(id, { "level": 2, "style": "patient" });
    s.pos = v(x, 0, mul(z, side));
    return s;
  }
  function shuffle(c_3, n) {
    let list = [];
    for (let i = 1, $e59 = n; i <= $e59; i += 1) {
      list.push(i);
    }
    for (let i_2 = n, $e60 = 2; i_2 >= $e60; i_2 += (-1)) {
      let j = add(Math.floor(mul(random(c_3), i_2)), 1);
      { const $r = [get(list, j), get(list, i_2)]; put(list, i_2, $r[0]); put(list, j, $r[1]); }
    }
    return list;
  }
  Coach_2.start = function (c_4, id_2, assisted) {
    let d = Drills.find(id_2);
    { const $r = [d, 0, 0, 0, 0, 0, 0, 0, false, undefined, undefined]; c_4.drill = $r[0]; c_4.ball = $r[1]; c_4.points = $r[2]; c_4.streak = $r[3]; c_4.best = $r[4]; c_4.misses = $r[5]; c_4.good = $r[6]; c_4.sum = $r[7]; c_4.hidden = $r[8]; c_4.ghost = $r[9]; c_4.question = $r[10]; }
    let me = c_4.seat;
    { const $r = [undefined, 0, true]; me.hit = $r[0]; me.busy = $r[1]; me.human = $r[2]; }
    me.pos = v(d.stand[0], 0, d.stand[1]);
    let seats = [me];
    if ((d.kind === "rally")) {
      let a = bot(3, 2.4, 7.2, (-1)), b = bot(4, (-2.4), 7.2, (-1));
      { const $r = [4, 4, true, true, "Coach", "Coach"]; a.level = $r[0]; b.level = $r[1]; a.coach = $r[2]; b.coach = $r[3]; a.name = $r[4]; b.name = $r[5]; }
      seats.push(a);
      seats.push(b);
    }
    c_4.m = Match.new({ "seats": seats, "drill": true, "pace": (truthy(assisted) ? Config.Sim.assistedPace : 1), "seed": c_4.seed, "outside": true });
    c_4.seed = add(mod((add(mul(c_4.seed, 7), 13)), 2147483646), 1);
    c_4.pace = c_4.m.pace;
    c_4.m.score.tie = false;
    if ((d.kind === "decide")) {
      c_4.order = shuffle(c_4, len(Drills.scenes));
    } else if ((d.kind === "place")) {
      c_4.order = shuffle(c_4, len(Drills.spots));
    }
    { const $r = ["ready", 1.6]; c_4.state = $r[0]; c_4.timer = $r[1]; }
    say(c_4, "drill", { "id": d.id, "balls": d.balls, "at": me.pos });
  };
  Coach_2.stop = function (c_5) {
    c_5.state = "off";
    if (truthy(c_5.m)) {
      { const $r = ["idle", undefined]; c_5.m.stage = $r[0]; c_5.m.ball = $r[1]; }
    }
  };
  function total(c_6) {
    return ((c_6.drill.balls > 0) ? mul(c_6.drill.balls, 3) : 60);
  }
  Coach_2.stars = function (c_7) {
    if ((c_7.drill.balls === 0)) {
      let n_2 = ((c_7.drill.kind === "rally") ? c_7.best : c_7.good);
      return ((n_2 >= 30) ? 3 : ((n_2 >= 15) ? 2 : ((n_2 >= 6) ? 1 : 0)));
    }
    let r = div(c_7.points, total(c_7));
    return ((r >= 0.8) ? 3 : ((r >= 0.55) ? 2 : ((r >= 0.3) ? 1 : 0)));
  };
  function finish(c_8) {
    c_8.state = "off";
    { const $r = ["idle", undefined, false, undefined]; c_8.m.stage = $r[0]; c_8.m.ball = $r[1]; c_8.hidden = $r[2]; c_8.ghost = $r[3]; }
    let d_2 = c_8.drill;
    let score = ((d_2.kind === "rally") ? c_8.best : ((d_2.kind === "endless") ? c_8.good : c_8.points));
    say(c_8, "done", { "id": d_2.id, "score": score, "max": ((d_2.balls > 0) ? total(c_8) : 0), "stars": Coach_2.stars(c_8), "skill": d_2.skill, "rating": Math.floor(add(mul(100, Math.min(1, ((d_2.balls > 0) ? div(c_8.points, total(c_8)) : div(score, 30)))), 0.5)), "balls": c_8.ball });
  }
  function judge(c_9, points, word, extra) {
    if (truthy(c_9.judged)) {
      return;
    }
    c_9.judged = true;
    c_9.points = add(c_9.points, points);
    if ((points > 0)) {
      c_9.good = add(c_9.good, 1);
      c_9.streak = add(c_9.streak, 1);
    } else {
      c_9.streak = 0;
      c_9.misses = add(c_9.misses, 1);
    }
    if ((c_9.drill.kind !== "rally")) {
      c_9.best = Math.max(c_9.best, c_9.streak);
    }
    let e_2 = (truthy(L.t = extra) ? L.t : []);
    { const $r = [points, word, c_9.streak, c_9.ball, c_9.drill.balls, c_9.points]; e_2.points = $r[0]; e_2.word = $r[1]; e_2.streak = $r[2]; e_2.ball = $r[3]; e_2.balls = $r[4]; e_2.total = $r[5]; }
    say(c_9, "judge", e_2);
    { const $r = ["rest", (((c_9.drill.kind === "decide") || (c_9.drill.kind === "place")) ? 4.5 : ((c_9.drill.kind === "endless") ? 0.35 : 1.3))]; c_9.state = $r[0]; c_9.timer = $r[1]; }
    c_9.hidden = false;
  }
  function feed(c_10) {
    let d_3 = c_10.drill, m = c_10.m;
    let flip = (truthy((truthy(L.t = d_3.mirror) ? (random(c_10) < 0.5) : L.t)) ? (-1) : 1);
    c_10.flip = flip;
    function near(a_2, j_2) {
      return add(a_2, mul((sub(mul(random(c_10), 2), 1)), j_2));
    }
    let speed = d_3.speed;
    if ((d_3.kind === "endless")) {
      speed = Math.min(19, add(10.5, mul(c_10.good, 0.3)));
    }
    let from = v(mul(d_3.from[0], flip), d_3.from[1], d_3.from[2]);
    let target = v(mul(near(d_3.target[0], d_3.jitter[0]), flip), 0, near(d_3.target[1], d_3.jitter[1]));
    let s_2 = Shots.solve(from, target, speed, d_3.top, 0, d_3.clear);
    Match.feed(m, from, s_2.vel, s_2.spin, (-1), d_3.serve, (flip > 0));
    { const $r = ["live", 0, undefined]; c_10.state = $r[0]; c_10.clock = $r[1]; c_10.want = $r[2]; }
    say(c_10, "feed", { "pos": from, "speed": speed });
    if ((d_3.kind === "read")) {
      let [spot, t] = Swing.meet(m.ball, c_10.seat.pos, 1, m.flight, c_10.seat.hand, "glass");
      { const $r = [spot, t]; c_10.want = $r[0]; c_10.wantTime = $r[1]; }
    }
  }
  function nextBall(c_11) {
    let d_4 = c_11.drill;
    if ((((((d_4.balls > 0) && (c_11.ball >= d_4.balls))) || (((d_4.kind === "endless") && (c_11.misses >= 3)))) || (((d_4.kind === "rally") && (c_11.misses >= 3))))) {
      return finish(c_11);
    }
    c_11.ball = add(c_11.ball, 1);
    c_11.judged = false;
    c_11.ghost = undefined;
    { const $r = ["idle", undefined]; c_11.m.stage = $r[0]; c_11.m.ball = $r[1]; }
    if ((d_4.kind === "serve")) {
      c_11.right = (mod(c_11.ball, 2) === 1);
      c_11.m.score.points[0] = (truthy(c_11.right) ? 0 : 1);
      c_11.seat.pos = v((truthy(c_11.right) ? 1.6 : (-1.6)), 0, add(Config.Court.serviceLine, 0.55));
      { const $r = ["ready", 0]; c_11.m.stage = $r[0]; c_11.m.wait = $r[1]; }
      c_11.state = "serve";
      say(c_11, "serve", { "right": c_11.right, "at": c_11.seat.pos });
    } else if ((d_4.kind === "decide")) {
      let s_3 = get(Drills.scenes, get(c_11.order, add(mod((sub(c_11.ball, 1)), len(c_11.order)), 1)));
      c_11.seat.pos = v(s_3.me[0], 0, s_3.me[1]);
      c_11.m.seats = [c_11.seat, bot(1, s_3.mate[0], s_3.mate[1], 1), bot(3, neg(s_3.a[0]), s_3.a[1], (-1)), bot(4, neg(s_3.b[0]), s_3.b[1], (-1))];
      c_11.m.ball = BallSim.new(v(s_3.ball[0], s_3.ball[1], s_3.ball[2]));
      c_11.m.last = c_11.m.ball.pos;
      let mix = shuffle(c_11, len(s_3.options));
      let options = [];
      for (let $t61 = mix, $k61 = listy($t61) ? null : keysOf($t61), $n61 = ($k61 || $t61).length, $i61 = 0; $i61 < $n61; $i61++) { const _ = $k61 ? $k61[$i61] : $i61 + 1, i_3 = $k61 ? $t61[$k61[$i61]] : $t61[$i61];
        options.push(get(s_3.options, i_3));
      }
      { const $r = [{ "scene": s_3, "options": options }, "ask", 0]; c_11.question = $r[0]; c_11.state = $r[1]; c_11.clock = $r[2]; }
      say(c_11, "ask", { "id": s_3.id, "options": options, "at": c_11.seat.pos });
    } else if ((d_4.kind === "place")) {
      let s_4 = get(Drills.spots, get(c_11.order, add(mod((sub(c_11.ball, 1)), len(c_11.order)), 1)));
      c_11.seat.pos = v(s_4.start[0], 0, s_4.start[1]);
      c_11.m.seats = [c_11.seat, bot(1, s_4.mate[0], s_4.mate[1], 1), bot(3, neg(s_4.a[0]), s_4.a[1], (-1)), bot(4, neg(s_4.b[0]), s_4.b[1], (-1))];
      c_11.m.ball = BallSim.new(v(s_4.ball[0], s_4.ball[1], s_4.ball[2]));
      c_11.m.last = c_11.m.ball.pos;
      { const $r = [v(s_4.best[0], 0, s_4.best[1]), "walk", 0]; c_11.want = $r[0]; c_11.state = $r[1]; c_11.clock = $r[2]; }
      c_11.spot = s_4;
      say(c_11, "place", { "id": s_4.id, "at": c_11.seat.pos, "seconds": 4 });
    } else {
      feed(c_11);
    }
  }
  Coach_2.answer = function (c_12, i_4) {
    if (((c_12.state !== "ask") || !truthy(c_12.question))) {
      return;
    }
    let s_5 = c_12.question.scene;
    let pick = get(c_12.question.options, i_4);
    let points_2 = (same(pick, s_5.best) ? (((c_12.clock < 3) ? 3 : 2)) : (same(pick, s_5.ok) ? 1 : 0));
    c_12.sum = add(c_12.sum, c_12.clock);
    judge(c_12, points_2, ((points_2 > 1) ? "j_right" : ((points_2 === 1) ? "j_ok" : "j_wrong")), { "why": (str("w_") + str(s_5.id)), "best": s_5.best, "seconds": c_12.clock });
    c_12.question = undefined;
  };
  Coach_2.mode = function (c_13) {
    return (truthy(L.t = get(MODES, c_13.drill.id)) ? L.t : (((c_13.drill.group === "air") ? "air" : ((c_13.drill.kind === "read") ? "glass" : "any"))));
  };
  function has(list_2, x_2) {
    for (let $t62 = list_2, $k62 = listy($t62) ? null : keysOf($t62), $n62 = ($k62 || $t62).length, $i62 = 0; $i62 < $n62; $i62++) { const __2 = $k62 ? $k62[$i62] : $i62 + 1, y = $k62 ? $t62[$k62[$i62]] : $t62[$i62];
      if (same(y, x_2)) {
        return true;
      }
    }
    return (len(list_2) === 0);
  }
  function value(c_14, reason, won, mine) {
    let d_5 = c_14.drill;
    if (!truthy(mine)) {
      return [0, "j_miss"];
    }
    if (!truthy(won)) {
      return [0, reason];
    }
    if (!truthy(has(d_5.want, mine.name))) {
      return [1, "j_other"];
    }
    let points_3 = 1;
    let z_2 = d_5.zone;
    if ((len(z_2) === 0)) {
      points_3 = add(points_3, 1);
    } else if (truthy(c_14.land)) {
      let x_3 = mul(c_14.land.x, ((truthy(L.t = c_14.flip) ? L.t : 1))), deep = neg(c_14.land.z);
      if ((((deep >= z_2[2]) && (deep <= z_2[3])) && (((((x_3 >= z_2[0]) && (x_3 <= z_2[1]))) || (((neg(x_3) >= z_2[0]) && (neg(x_3) <= z_2[1]))))))) {
        points_3 = add(points_3, 1);
      }
    }
    if ((Math.abs(mine.timing) < 0.45)) {
      points_3 = add(points_3, 1);
    }
    return [points_3, ((points_3 === 3) ? "j_perfect" : ((points_3 === 2) ? "j_good" : "j_in"))];
  }
  Coach_2.step = function (c_15, dt) {
    if ((c_15.state === "off")) {
      return;
    }
    let m_2 = c_15.m, d_6 = c_15.drill;
    c_15.clock = add(c_15.clock, dt);
    if (((c_15.state === "ready") || (c_15.state === "rest"))) {
      c_15.timer = sub(c_15.timer, dt);
      if (truthy((truthy(L.t = m_2.ball) ? (m_2.stage !== "idle") : L.t))) {
        Match.step(m_2, dt);
      }
      if ((c_15.timer <= 0)) {
        nextBall(c_15);
      }
      return;
    }
    if ((c_15.state === "ask")) {
      if ((c_15.clock > 12)) {
        Coach_2.answer(c_15, 0);
      }
      return;
    }
    if ((c_15.state === "walk")) {
      if ((c_15.clock >= 4)) {
        let off = Swing.distance(c_15.seat.pos, c_15.want);
        c_15.ghost = { "spot": c_15.want };
        judge(c_15, ((off < 0.7) ? 3 : ((off < 1.2) ? 2 : ((off < 1.9) ? 1 : 0))), ((off < 0.7) ? "j_perfect" : ((off < 1.9) ? "j_close" : "j_far")), { "off": off, "why": (str("w_") + str(c_15.spot.id)) });
      }
      return;
    }
    Match.step(m_2, dt);
    if ((((d_6.kind === "read") && (c_15.state === "live")) && (m_2.stage === "live"))) {
      if (((m_2.flight.bounces >= 1) && !truthy(c_15.hidden))) {
        c_15.hidden = true;
        say(c_15, "hide");
      }
      if (!truthy(c_15.want)) {
        judge(c_15, 0, "j_miss");
      } else if ((mul(m_2.tick, BallSim.STEP) >= c_15.wantTime)) {
        let off_2 = Swing.distance(c_15.seat.pos, c_15.want);
        let best = Math.min(off_2, Swing.distance(c_15.seat.pos, v(sub(mul(2, m_2.ball.pos.x), c_15.want.x), 0, c_15.want.z)));
        c_15.sum = add(c_15.sum, best);
        c_15.ghost = { "spot": c_15.want, "ball": m_2.ball.pos };
        judge(c_15, ((best < 0.45) ? 3 : ((best < 0.85) ? 2 : ((best < 1.4) ? 1 : 0))), ((best < 0.45) ? "j_perfect" : ((best < 1.4) ? "j_close" : "j_far")), { "off": best });
        c_15.timer = 1.8;
      }
    }
  };
  Coach_2.drain = function (c_16) {
    let list_3 = (truthy(c_16.m) ? Match.drain(c_16.m) : []);
    let d_7 = c_16.drill;
    for (let $t63 = list_3, $k63 = listy($t63) ? null : keysOf($t63), $n63 = ($k63 || $t63).length, $i63 = 0; $i63 < $n63; $i63++) { const __3 = $k63 ? $k63[$i63] : $i63 + 1, e_3 = $k63 ? $t63[$k63[$i63]] : $t63[$i63];
      if (((e_3.kind === "hit") && same(e_3.by, c_16.seat.id))) {
        { const $r = [e_3, undefined]; c_16.mine = $r[0]; c_16.land = $r[1]; }
        if ((d_7.kind === "rally")) {
          c_16.count = add(((truthy(L.t = c_16.count) ? L.t : 0)), 1);
          c_16.best = Math.max(c_16.best, c_16.count);
          c_16.good = add(c_16.good, 1);
          say(c_16, "count", { "count": c_16.count, "best": c_16.best });
        }
      } else if (((e_3.kind === "launch") && (e_3.by === 0))) {
        { const $r = [undefined, undefined, 0]; c_16.mine = $r[0]; c_16.land = $r[1]; c_16.count = $r[2]; }
      } else if (truthy((truthy(L.t = (((e_3.kind === "touch") && (e_3.name === "Ground")) && c_16.mine)) ? !truthy(c_16.land) : L.t))) {
        c_16.land = e_3.pos;
        if (((((d_7.kind === "shot") && !truthy(c_16.judged)) && (e_3.pos.z < 0)) && (e_3.surface === "turf"))) {
          let [points_4, word_2] = value(c_16, "", true, c_16.mine);
          judge(c_16, points_4, word_2, { "name": c_16.mine.name, "timing": c_16.mine.timing, "land": e_3.pos, "speed": c_16.mine.speed });
        } else if (((((d_7.kind === "endless") && !truthy(c_16.judged)) && (e_3.pos.z < 0)) && (e_3.surface === "turf"))) {
          judge(c_16, 1, "j_in", { "name": c_16.mine.name });
        }
      } else if (((e_3.kind === "verdict") && (c_16.state !== "off"))) {
        if ((d_7.kind === "serve")) {
          let good = ((e_3.what === "point") || ((e_3.what === "let")));
          let [points_5, word_3] = value(c_16, e_3.reason, (truthy(L.t = good) ? (c_16.mine !== undefined) : L.t), c_16.mine);
          judge(c_16, points_5, word_3, { "name": (truthy(c_16.mine) ? c_16.mine.name : ""), "land": c_16.land, "timing": (truthy(c_16.mine) ? c_16.mine.timing : 0) });
        } else if ((d_7.kind === "rally")) {
          judge(c_16, 0, (((e_3.reason === "secondBounce") && (e_3.side === (-1))) ? "j_miss" : e_3.reason), { "count": c_16.count });
        } else if (!truthy(c_16.judged)) {
          judge(c_16, 0, (truthy(c_16.mine) ? e_3.reason : "j_miss"));
        }
      } else if ((e_3.kind === "again")) {
        if ((d_7.kind === "serve")) {
          c_16.mine = undefined;
        }
      }
    }
    for (let $t64 = c_16.events, $k64 = listy($t64) ? null : keysOf($t64), $n64 = ($k64 || $t64).length, $i64 = 0; $i64 < $n64; $i64++) { const __4 = $k64 ? $k64[$i64] : $i64 + 1, e_4 = $k64 ? $t64[$k64[$i64]] : $t64[$i64];
      list_3.push(e_4);
    }
    c_16.events = [];
    return list_3;
  };
  return Coach_2;
})();

export const Racket = (() => {
  let Racket_2 = [];
  function o(id, level, power, control, spin, sweet, speed) {
    return { "id": id, "level": level, "stats": { "power": power, "control": control, "spin": spin, "sweet": sweet, "speed": speed } };
  }
  function l(id_2, level_2) {
    return { "id": id_2, "level": level_2, "stats": undefined };
  }
  Racket_2.parts = [{ "id": "shape", "look": false, "options": [o("round", 1, (-2), 2, 0, 2, (-2)), o("teardrop", 1, 0, 0, 0, 0, 0), o("diamond", 3, 3, (-1), 0, (-2), 0)] }, { "id": "weight", "look": false, "options": [o("light", 1, (-2), 0, 0, 0, 2), o("medium", 1, 0, 0, 0, 0, 0), o("heavy", 4, 2, 0, 0, 0, (-2))] }, { "id": "balance", "look": false, "options": [o("low", 2, (-2), 1, 0, 0, 1), o("mid", 1, 0, 0, 0, 0, 0), o("high", 2, 2, (-1), 0, 0, (-1))] }, { "id": "core", "look": false, "options": [o("soft", 1, 1, (-2), 0, 1, 0), o("mediumCore", 1, 0, 0, 0, 0, 0), o("hard", 5, 0, 2, 0, (-2), 0)] }, { "id": "face", "look": false, "options": [o("fibreglass", 1, 0, (-1), 0, 1, 0), o("carbon", 3, 0, 1, 0, (-1), 0), o("aluminised", 6, 1, 0, 0, (-1), 0)] }, { "id": "surface", "look": false, "options": [o("smooth", 1, 0, 1, (-1), 0, 0), o("sandy", 2, 0, (-1), 2, 0, (-1)), o("relief", 7, (-1), 0, 2, (-1), 0)] }, { "id": "grip", "look": false, "options": [o("thin", 1, 0, (-1), 1, 0, 0), o("standard", 1, 0, 0, 0, 0, 0), o("thick", 2, 0, 1, (-1), 0, 0)] }, { "id": "colour", "look": true, "options": [l("clay", 1), l("sea", 1), l("lime", 1), l("night", 2), l("coral", 3), l("snow", 4), l("grape", 6), l("gold", 12)] }, { "id": "second", "look": true, "options": [l("ink", 1), l("snow", 1), l("clay", 2), l("sea", 2), l("lime", 3), l("coral", 5), l("gold", 14)] }, { "id": "pattern", "look": true, "options": [l("plain", 1), l("stripe", 1), l("split", 3), l("rings", 5), l("wave", 8), l("glassLines", 10)] }, { "id": "finish", "look": true, "options": [l("matt", 1), l("gloss", 2), l("metal", 9)] }, { "id": "guard", "look": true, "options": [l("ink", 1), l("snow", 1), l("same", 2), l("gold", 11)] }, { "id": "cord", "look": true, "options": [l("ink", 1), l("snow", 1), l("clay", 3), l("lime", 4)] }, { "id": "overgrip", "look": true, "options": [l("snow", 1), l("ink", 1), l("sea", 2), l("coral", 4), l("lime", 5)] }, { "id": "sticker", "look": true, "options": [l("none", 1), l("ball", 2), l("bolt", 4), l("star", 6), l("crab", 8), l("crown", 15)] }, { "id": "trail", "look": true, "options": [l("classic", 1), l("sea", 3), l("ember", 6), l("ribbon", 9), l("stars", 13)] }];
  Racket_2.colours = { "clay": [0.89, 0.34, 0.18], "sea": [0.11, 0.55, 0.78], "lime": [0.78, 0.95, 0.2], "night": [0.09, 0.13, 0.24], "coral": [1, 0.45, 0.42], "snow": [0.95, 0.96, 0.97], "grape": [0.42, 0.24, 0.62], "gold": [0.93, 0.72, 0.26], "ink": [0.1, 0.12, 0.15] };
  Racket_2.standard = { "shape": "teardrop", "weight": "medium", "balance": "mid", "core": "mediumCore", "face": "fibreglass", "surface": "smooth", "grip": "standard", "colour": "clay", "second": "ink", "pattern": "stripe", "finish": "matt", "guard": "ink", "cord": "ink", "overgrip": "snow", "sticker": "none", "trail": "classic" };
  Racket_2.option = function (part, id_3) {
    for (let $t65 = Racket_2.parts, $k65 = listy($t65) ? null : keysOf($t65), $n65 = ($k65 || $t65).length, $i65 = 0; $i65 < $n65; $i65++) { const _ = $k65 ? $k65[$i65] : $i65 + 1, p = $k65 ? $t65[$k65[$i65]] : $t65[$i65];
      if (same(p.id, part)) {
        for (let $t66 = p.options, $k66 = listy($t66) ? null : keysOf($t66), $n66 = ($k66 || $t66).length, $i66 = 0; $i66 < $n66; $i66++) { const __2 = $k66 ? $k66[$i66] : $i66 + 1, x = $k66 ? $t66[$k66[$i66]] : $t66[$i66];
          if (same(x.id, id_3)) {
            return x;
          }
        }
      }
    }
    return undefined;
  };
  Racket_2.clean = function (build, level_3) {
    let out = [];
    for (let $t67 = Racket_2.parts, $k67 = listy($t67) ? null : keysOf($t67), $n67 = ($k67 || $t67).length, $i67 = 0; $i67 < $n67; $i67++) { const __3 = $k67 ? $k67[$i67] : $i67 + 1, p_2 = $k67 ? $t67[$k67[$i67]] : $t67[$i67];
      let want = ((L.type(build) === "table") ? get((build), p_2.id) : undefined);
      let x_2 = ((L.type(want) === "string") ? Racket_2.option(p_2.id, want) : undefined);
      put(out, p_2.id, (truthy((truthy(L.t = x_2) ? (x_2.level <= level_3) : L.t)) ? x_2.id : get(Racket_2.standard, p_2.id)));
    }
    return out;
  };
  Racket_2.stats = function (build_2) {
    let sum = { "power": 0, "control": 0, "spin": 0, "sweet": 0, "speed": 0 };
    for (let $t68 = Racket_2.parts, $k68 = listy($t68) ? null : keysOf($t68), $n68 = ($k68 || $t68).length, $i68 = 0; $i68 < $n68; $i68++) { const __4 = $k68 ? $k68[$i68] : $i68 + 1, p_3 = $k68 ? $t68[$k68[$i68]] : $t68[$i68];
      if (!truthy(p_3.look)) {
        let x_3 = Racket_2.option(p_3.id, get(build_2, p_3.id));
        if (truthy((truthy(L.t = x_3) ? x_3.stats : L.t))) {
          sum.power = add(sum.power, x_3.stats.power);
          sum.control = add(sum.control, x_3.stats.control);
          sum.spin = add(sum.spin, x_3.stats.spin);
          sum.sweet = add(sum.sweet, x_3.stats.sweet);
          sum.speed = add(sum.speed, x_3.stats.speed);
        }
      }
    }
    return sum;
  };
  Racket_2.feel = function (build_3) {
    let s = Racket_2.stats(build_3);
    return { "power": add(1, mul(s.power, 0.01)), "error": sub(1, mul(s.control, 0.03)), "spin": add(1, mul(s.spin, 0.05)), "window": add(1, mul(s.sweet, 0.025)), "reach": add(1, mul(s.speed, 0.006)) };
  };
  return Racket_2;
})();

export const Room = (() => {
  let Room_2 = [];
  Room_2.GRACE = 0.25;
  Room_2.AGAIN = 15;
  Room_2.SERVE_TIME = 20;
  let NAMES = ["Nia", "Tomás", "Aiko", "Leo", "Marta", "Sami", "Vera", "Hugo", "Inês", "Karim", "Lena", "Rui"];
  let PRIVATE = { "touch": true, "leaves": true, "idle": true, "start": true };
  function dice(r, n) {
    r.dice = mod((mul(r.dice, 48271)), 2147483647);
    return add(mod(r.dice, n), 1);
  }
  function botSeat(r_2, id) {
    let base = Racket.standard;
    let colours = ["sea", "lime", "coral", "night", "grape", "snow"];
    let racket = L.table_clone(base);
    racket.shape = get((["round", "teardrop", "diamond"]), dice(r_2, 3));
    { const $r = [get(colours, dice(r_2, 6)), get(colours, dice(r_2, 6))]; racket.colour = $r[0]; racket.second = $r[1]; }
    racket.pattern = get((["stripe", "split", "rings", "wave"]), dice(r_2, 4));
    let level = (((id <= 2) && (r_2.kind !== "quick")) ? Math.min(4, add(r_2.level, (((r_2.level < 3) ? 1 : 0)))) : r_2.level);
    return Match.seat(id, { "level": level, "style": get(Brain.styleOrder, dice(r_2, 4)), "name": get(NAMES, add(mod((add(fdiv(r_2.dice, 7), mul(id, 3))), len(NAMES)), 1)), "look": { "face": add(mod((add(r_2.looks, mul(id, 3))), 8), 1), "racket": racket } });
  }
  function begin(r_3) {
    { const $r = [undefined, false]; r_3.auto = $r[0]; r_3.told = $r[1]; }
    r_3.looks = mod(fdiv(r_3.dice, 64), 8);
    let seats = [];
    for (let id_2 = 1, $e69 = 4; id_2 <= $e69; id_2 += 1) {
      put(seats, id_2, botSeat(r_3, id_2));
    }
    r_3.m = Match.new({ "seats": seats, "format": r_3.format, "deuce": r_3.deuce, "strict": true, "replays": true, "seed": add(dice(r_3, 2000000), 1), "first": dice(r_3, 2), "grace": Room_2.GRACE, "pace": (truthy(r_3.assisted) ? Config.Sim.assistedPace : 1) });
    { const $r = [0, 0, 0]; r_3.places = $r[0]; r_3.idle = $r[1]; r_3.over = $r[2]; }
    for (let $t70 = r_3.members, $k70 = listy($t70) ? null : keysOf($t70), $n70 = ($k70 || $t70).length, $i70 = 0; $i70 < $n70; $i70++) { const _ = $k70 ? $k70[$i70] : $i70 + 1, u = $k70 ? $t70[$k70[$i70]] : $t70[$i70];
      Room_2.sit(r_3, u);
    }
    Match.start(r_3.m);
    { const $r = ["dead", Cinema.INTRO]; r_3.m.stage = $r[0]; r_3.m.wait = $r[1]; }
  }
  Room_2.new = function (o) {
    let r_4 = { "id": o.id, "kind": o.kind, "assisted": (o.assisted !== false), "format": (truthy(L.t = o.format) ? L.t : "tiebreak"), "deuce": (truthy(L.t = o.deuce) ? L.t : "star"), "venue": (truthy(L.t = o.venue) ? L.t : "sunset"), "level": (truthy(L.t = o.level) ? L.t : 2), "owner": o.owner, "dice": (truthy(L.t = o.seed) ? L.t : 4242), "paused": false, "stopped": 0, "members": [], "out": [], "places": 0, "idle": 0, "over": 0, "m": undefined, "round": o.round, "now": 0 };
    begin(r_4);
    return r_4;
  };
  Room_2.count = function (r_5) {
    let n_2 = 0;
    for (let $t71 = r_5.members, $k71 = listy($t71) ? null : keysOf($t71), $n71 = ($k71 || $t71).length, $i71 = 0; $i71 < $n71; $i71++) { const __2 = $k71 ? $k71[$i71] : $i71 + 1;
      n_2 = add(n_2, 1);
    }
    return n_2;
  };
  function tell(r_6, e) {
    r_6.out.push(e);
  }
  Room_2.describe = function (s) {
    return { "id": s.id, "human": s.human, "user": s.user, "name": s.name, "hand": s.hand, "level": s.level, "look": s.look, "assisted": s.assisted, "feel": s.feel, "x": s.pos.x, "z": s.pos.z };
  };
  Room_2.sit = function (r_7, u_2) {
    let old = Match.find(r_7.m, u_2.seat);
    if (!truthy(old)) {
      return;
    }
    let s_2 = Match.seat(u_2.seat, { "human": true, "hand": u_2.hand, "assisted": u_2.assisted, "name": u_2.name, "feel": Racket.feel(u_2.racket), "look": { "face": 1, "racket": u_2.racket } });
    { const $r = [u_2.id, old.pos]; s_2.user = $r[0]; s_2.pos = $r[1]; }
    for (let $t72 = r_7.m.seats, $k72 = listy($t72) ? null : keysOf($t72), $n72 = ($k72 || $t72).length, $i72 = 0; $i72 < $n72; $i72++) { const i = $k72 ? $k72[$i72] : $i72 + 1, x = $k72 ? $t72[$k72[$i72]] : $t72[$i72];
      if (same(x, old)) {
        put(r_7.m.seats, i, s_2);
      }
    }
    { const $r = [true, 1, 0, []]; u_2.sat = $r[0]; u_2.budget = $r[1]; u_2.perfect = $r[2]; u_2.wonWith = $r[3]; }
    tell(r_7, { "kind": "seat", "seat": Room_2.describe(s_2) });
  };
  Room_2.join = function (r_8, who) {
    if (truthy(get(r_8.members, who.id))) {
      return get(r_8.members, who.id).seat;
    }
    let taken = [];
    for (let $t73 = r_8.members, $k73 = listy($t73) ? null : keysOf($t73), $n73 = ($k73 || $t73).length, $i73 = 0; $i73 < $n73; $i73++) { const __3 = $k73 ? $k73[$i73] : $i73 + 1, u_3 = $k73 ? $t73[$k73[$i73]] : $t73[$i73];
      put(taken, u_3.seat, true);
    }
    let best = undefined;
    for (let $t74 = (((who.side === 2) ? [2, 1, 4, 3] : [1, 2, 3, 4])), $k74 = listy($t74) ? null : keysOf($t74), $n74 = ($k74 || $t74).length, $i74 = 0; $i74 < $n74; $i74++) { const __4 = $k74 ? $k74[$i74] : $i74 + 1, id_3 = $k74 ? $t74[$k74[$i74]] : $t74[$i74];
      if ((!truthy(get(taken, id_3)) && !truthy(best))) {
        best = id_3;
      }
    }
    if (!truthy(best)) {
      return undefined;
    }
    if (((r_8.kind === "quick") && (Room_2.count(r_8) === 1))) {
      let other = (truthy((truthy(L.t = taken[0]) ? L.t : taken[1])) ? [3, 4] : [1, 2]);
      best = ((who.side === 2) ? other[1] : other[0]);
    }
    let u_4 = { "id": who.id, "name": who.name, "hand": (truthy(L.t = who.hand) ? L.t : 1), "assisted": (who.assisted !== false), "racket": who.racket, "seat": best, "sat": false, "budget": 1, "stamp": 0, "spent": 0, "perfect": 0, "wonWith": [] };
    put(r_8.members, who.id, u_4);
    if (((r_8.m.stage !== "live") && (r_8.m.stage !== "drop"))) {
      Room_2.sit(r_8, u_4);
    }
    return best;
  };
  Room_2.leave = function (r_9, user) {
    let u_5 = get(r_9.members, user);
    if (!truthy(u_5)) {
      return;
    }
    put(r_9.members, user, undefined);
    let s_3 = Match.find(r_9.m, u_5.seat);
    if (truthy((truthy(L.t = s_3) ? same(s_3.user, user) : L.t))) {
      { const $r = [false, undefined, [], 0, true]; s_3.human = $r[0]; s_3.user = $r[1]; s_3.brain = $r[2]; s_3.run = $r[3]; s_3.assisted = $r[4]; }
      { const $r = [r_9.level, "patient", { "power": 1, "error": 1, "spin": 1, "window": 1, "reach": 1 }]; s_3.level = $r[0]; s_3.style = $r[1]; s_3.feel = $r[2]; }
      tell(r_9, { "kind": "left", "name": u_5.name });
      tell(r_9, { "kind": "seat", "seat": Room_2.describe(s_3) });
    }
  };
  function finite(x_2) {
    return (((L.type(x_2) === "number") && same(x_2, x_2)) && (Math.abs(x_2) < 100));
  }
  Room_2.move = function (r_10, user_2, x_3, z, place) {
    let u_6 = get(r_10.members, user_2);
    if (((((!truthy(u_6) || !truthy(u_6.sat)) || !same(place, r_10.places)) || !truthy(finite(x_3))) || !truthy(finite(z)))) {
      return;
    }
    let s_4 = Match.find(r_10.m, u_6.seat), m = r_10.m;
    if ((!truthy(s_4) || !truthy(s_4.human))) {
      return;
    }
    if (((m.stage === "ready") || (m.stage === "drop"))) {
      if (same(Score.server(m.score), s_4.id)) {
        return;
      }
    }
    let dx = sub(x_3, s_4.pos.x), dz = sub(z, s_4.pos.z);
    let far = Math.sqrt(add(mul(dx, dx), mul(dz, dz)));
    if ((far < 0.0001)) {
      return;
    }
    let may = Math.min(far, u_6.budget);
    u_6.budget = sub(u_6.budget, may);
    if ((may < sub(far, 0.02))) {
      u_6.spent = add(u_6.spent, 1);
    }
    let side = Match.sideOf(m, s_4.pair);
    let n_3 = Math.max(1, L.math_ceil(div(may, 0.12)));
    for (let __5 = 1, $e75 = n_3; __5 <= $e75; __5 += 1) {
      s_4.pos = Walk.step(s_4.pos, div(mul(div(dx, far), may), n_3), div(mul(div(dz, far), may), n_3), side, 0.2);
    }
  };
  Room_2.act = function (r_11, user_3, w) {
    let u_7 = get(r_11.members, user_3);
    if (((!truthy(u_7) || !truthy(u_7.sat)) || (L.type(w) !== "table"))) {
      return false;
    }
    let m_2 = r_11.m;
    if ((w.k === "skip")) {
      if ((((m_2.stage === "dead") && (m_2.wait > 0.4)) && (Room_2.count(r_11) === 1))) {
        m_2.wait = 0.4;
      }
      return true;
    } else if ((w.k === "press")) {
      r_11.idle = 0;
      if (!truthy(Match.press(m_2, u_7.seat))) {
        tell(r_11, { "kind": "deny", "to": user_3, "launches": m_2.launches });
      }
      return true;
    } else if ((((((w.k === "swing") && (L.type(w.order) === "table")) && (L.type(w.launch) === "number")) && (L.type(w.tick) === "number")) && same(w.tick, w.tick))) {
      if ((w.x !== undefined)) {
        Room_2.move(r_11, user_3, w.x, w.z, w.place);
      }
      let before = len(m_2.events);
      let h = Match.swing(m_2, u_7.seat, w.order, w.launch, Math.floor(w.tick));
      if ((!truthy(h) && (len(m_2.events) === before))) {
        tell(r_11, { "kind": "deny", "to": user_3, "launches": m_2.launches });
      }
      return true;
    } else if ((w.k === "choose")) {
      Match.choose(m_2, u_7.seat, (w.right === true));
      return true;
    } else if (((w.k === "again") && (m_2.stage === "over"))) {
      u_7.again = true;
      return true;
    }
    return false;
  };
  function notes(r_12, e_2) {
    for (let $t76 = r_12.members, $k76 = listy($t76) ? null : keysOf($t76), $n76 = ($k76 || $t76).length, $i76 = 0; $i76 < $n76; $i76++) { const __6 = $k76 ? $k76[$i76] : $i76 + 1, u_8 = $k76 ? $t76[$k76[$i76]] : $t76[$i76];
      if (truthy((truthy(L.t = (((e_2.kind === "hit") && same(e_2.by, u_8.seat)) && u_8.sat)) ? (Math.abs(e_2.timing) < 0.3) : L.t))) {
        u_8.perfect = add(u_8.perfect, 1);
      }
      if (truthy((truthy(L.t = (truthy(L.t = ((e_2.kind === "point") && e_2.winner)) ? same(e_2.by, u_8.seat) : L.t)) ? e_2.name : L.t))) {
        put(u_8.wonWith, e_2.name, true);
      }
    }
  }
  Room_2.time = function (r_13) {
    let m_3 = r_13.m;
    return sub(r_13.now, div((add(mul(m_3.tick, BallSim.STEP), m_3.acc)), m_3.pace));
  };
  Room_2.step = function (r_14, dt, now) {
    let m_4 = r_14.m;
    r_14.now = now;
    if (truthy(r_14.paused)) {
      let waiting = r_14.out;
      r_14.out = [];
      return waiting;
    }
    for (let $t77 = r_14.members, $k77 = listy($t77) ? null : keysOf($t77), $n77 = ($k77 || $t77).length, $i77 = 0; $i77 < $n77; $i77++) { const __7 = $k77 ? $k77[$i77] : $i77 + 1, u_9 = $k77 ? $t77[$k77[$i77]] : $t77[$i77];
      let s_5 = Match.find(m_4, u_9.seat);
      if (truthy(s_5)) {
        u_9.budget = Math.min(0.9, add(u_9.budget, mul(mul(mul(dt, Config.Player.speed), s_5.feel.reach), 1.2)));
      }
    }
    if ((m_4.stage === "ready")) {
      let s_6 = Match.find(m_4, Score.server(m_4.score));
      r_14.idle = add(r_14.idle, dt);
      if (truthy((truthy(L.t = (truthy(L.t = s_6) ? s_6.human : L.t)) ? (r_14.idle > Room_2.SERVE_TIME) : L.t))) {
        { const $r = [false, s_6, 0]; s_6.human = $r[0]; r_14.auto = $r[1]; r_14.idle = $r[2]; }
      }
    } else {
      r_14.idle = 0;
    }
    Match.step(m_4, dt);
    for (let $t78 = Match.drain(m_4), $k78 = listy($t78) ? null : keysOf($t78), $n78 = ($k78 || $t78).length, $i78 = 0; $i78 < $n78; $i78++) { const __8 = $k78 ? $k78[$i78] : $i78 + 1, e_3 = $k78 ? $t78[$k78[$i78]] : $t78[$i78];
      notes(r_14, e_3);
      if (truthy(e_3.shot)) {
        let x_4 = e_3.shot;
        e_3.shot = { "name": x_4.name, "pos": x_4.pos, "vel": x_4.vel, "spin": x_4.spin, "timing": x_4.timing, "stretch": x_4.stretch, "side": x_4.side };
      }
      if ((e_3.kind === "launch")) {
        e_3.time = sub(r_14.now, div((add(mul(m_4.tick, BallSim.STEP), m_4.acc)), m_4.pace));
        if (truthy((truthy(L.t = r_14.auto) ? (e_3.name !== "drop") : L.t))) {
          if (truthy(r_14.auto.user)) {
            r_14.auto.human = true;
          }
          r_14.auto = undefined;
        }
      } else if ((e_3.kind === "place")) {
        r_14.places = add(r_14.places, 1);
        for (let $t79 = r_14.members, $k79 = listy($t79) ? null : keysOf($t79), $n79 = ($k79 || $t79).length, $i79 = 0; $i79 < $n79; $i79++) { const __9 = $k79 ? $k79[$i79] : $i79 + 1, u_10 = $k79 ? $t79[$k79[$i79]] : $t79[$i79];
          if (!truthy(u_10.sat)) {
            Room_2.sit(r_14, u_10);
          }
        }
        { const $r = [r_14.places, Score.copy(m_4.score), [], m_4.launches]; e_3.n = $r[0]; e_3.score = $r[1]; e_3.at = $r[2]; e_3.launches = $r[3]; }
        for (let $t80 = m_4.seats, $k80 = listy($t80) ? null : keysOf($t80), $n80 = ($k80 || $t80).length, $i80 = 0; $i80 < $n80; $i80++) { const i_2 = $k80 ? $k80[$i80] : $i80 + 1, s_7 = $k80 ? $t80[$k80[$i80]] : $t80[$i80];
          put(e_3.at, i_2, [s_7.pos.x, s_7.pos.z]);
        }
      } else if ((e_3.kind === "again")) {
        e_3.launches = m_4.launches;
      } else if (((((e_3.kind === "point") || (e_3.kind === "ends")) || (e_3.kind === "choose")) || (e_3.kind === "match"))) {
        e_3.score = Score.copy(m_4.score);
      }
      if (!truthy(get(PRIVATE, e_3.kind))) {
        tell(r_14, e_3);
      }
    }
    if ((m_4.stage === "over")) {
      r_14.over = add(r_14.over, dt);
      let all = true, n_4 = 0;
      for (let $t81 = r_14.members, $k81 = listy($t81) ? null : keysOf($t81), $n81 = ($k81 || $t81).length, $i81 = 0; $i81 < $n81; $i81++) { const __10 = $k81 ? $k81[$i81] : $i81 + 1, u_11 = $k81 ? $t81[$k81[$i81]] : $t81[$i81];
        n_4 = add(n_4, 1);
        if (!truthy(u_11.again)) {
          all = false;
        }
      }
      let open = ((r_14.kind === "quick") || (r_14.kind === "friends"));
      if (truthy((((n_4 > 0) && (r_14.kind !== "cup")) && ((truthy(L.t = ((truthy(L.t = all) ? (r_14.over > 1) : L.t))) ? L.t : ((truthy(L.t = open) ? (r_14.over > Room_2.AGAIN) : L.t))))))) {
        for (let $t82 = r_14.members, $k82 = listy($t82) ? null : keysOf($t82), $n82 = ($k82 || $t82).length, $i82 = 0; $i82 < $n82; $i82++) { const __11 = $k82 ? $k82[$i82] : $i82 + 1, u_12 = $k82 ? $t82[$k82[$i82]] : $t82[$i82];
          u_12.again = undefined;
        }
        begin(r_14);
        tell(r_14, { "kind": "state", "state": Room_2.state(r_14) });
        let out = [];
        for (let $t83 = r_14.out, $k83 = listy($t83) ? null : keysOf($t83), $n83 = ($k83 || $t83).length, $i83 = 0; $i83 < $n83; $i83++) { const __12 = $k83 ? $k83[$i83] : $i83 + 1, e_4 = $k83 ? $t83[$k83[$i83]] : $t83[$i83];
          if ((e_4.kind === "state")) {
            out.push(e_4);
          }
        }
        r_14.out = [];
        return out;
      }
    }
    let out_2 = r_14.out;
    r_14.out = [];
    return out_2;
  };
  Room_2.pause = function (r_15, on) {
    if (((((r_15.kind !== "solo") && (r_15.kind !== "cup"))) || same(r_15.paused, on))) {
      return;
    }
    r_15.paused = on;
    if (truthy(on)) {
      r_15.stopped = r_15.now;
      tell(r_15, { "kind": "pause" });
    } else {
      tell(r_15, { "kind": "resume", "gap": sub(r_15.now, r_15.stopped) });
    }
  };
  Room_2.near = function (r_16) {
    let list = [r_16.places], goes = [0, 0];
    for (let $t84 = r_16.m.seats, $k84 = listy($t84) ? null : keysOf($t84), $n84 = ($k84 || $t84).length, $i84 = 0; $i84 < $n84; $i84++) { const __13 = $k84 ? $k84[$i84] : $i84 + 1, s_8 = $k84 ? $t84[$k84[$i84]] : $t84[$i84];
      list.push(div(L.math_round(mul(s_8.pos.x, 100)), 100));
      list.push(div(L.math_round(mul(s_8.pos.z, 100)), 100));
      if (truthy((truthy(L.t = s_8.brain.plan) ? !truthy(s_8.human) : L.t))) {
        put(goes, s_8.pair, s_8.id);
      }
    }
    list.push(goes[0]);
    list.push(goes[1]);
    return list;
  };
  Room_2.state = function (r_17) {
    let m_5 = r_17.m, seats_2 = [];
    for (let $t85 = m_5.seats, $k85 = listy($t85) ? null : keysOf($t85), $n85 = ($k85 || $t85).length, $i85 = 0; $i85 < $n85; $i85++) { const i_3 = $k85 ? $k85[$i85] : $i85 + 1, s_9 = $k85 ? $t85[$k85[$i85]] : $t85[$i85];
      put(seats_2, i_3, Room_2.describe(s_9));
    }
    let l = m_5.launch;
    return { "id": r_17.id, "kind": r_17.kind, "venue": r_17.venue, "format": r_17.format, "deuce": r_17.deuce, "pace": m_5.pace, "level": r_17.level, "round": r_17.round, "seats": seats_2, "score": Score.copy(m_5.score), "stage": m_5.stage, "opening": (((((m_5.points === 0) && (m_5.stage === "dead")) && (m_5.attempt === 1)) && (m_5.launches === 0)) ? m_5.wait : 0), "attempt": m_5.attempt, "n": r_17.places, "paused": (r_17.paused === true), "launches": m_5.launches, "launch": (truthy((truthy(L.t = l) ? m_5.ball : L.t)) ? { "id": l.id, "by": l.by, "name": l.name, "pos": l.pos, "vel": l.vel, "spin": l.spin, "ref": l.ref, "time": Room_2.time(r_17) } : undefined) };
  };
  Room_2.result = function (r_18, user_4) {
    let u_13 = get(r_18.members, user_4), m_6 = r_18.m;
    if (((!truthy(u_13) || !truthy(u_13.sat)) || (m_6.stage !== "over"))) {
      return [undefined, undefined];
    }
    let s_10 = Match.find(m_6, u_13.seat);
    return [s_10.stats, { "won": same(m_6.score.winner, s_10.pair), "points": m_6.points, "longest": m_6.longest, "perfect": u_13.perfect, "wonWith": u_13.wonWith, "level": r_18.level }];
  };
  return Room_2;
})();

export const Profile = (() => {
  let Profile_2 = [];
  Profile_2.VERSION = 1;
  Profile_2.settings = [{ "id": "mode", "options": ["assisted", "advanced"] }, { "id": "tracking", "options": ["full_", "soft_", "off"] }, { "id": "fov", "options": ["80", "90", "100", "70"] }, { "id": "vignette", "options": ["off", "on"] }, { "id": "shake", "options": ["off", "on"] }, { "id": "dot", "options": ["off", "on"] }, { "id": "cue", "options": ["on", "off"] }, { "id": "hand", "options": ["rightHand", "leftHand"] }, { "id": "colours", "options": ["normal", "redgreen", "blueyellow", "contrast"] }, { "id": "sound", "options": ["on", "low_", "off"] }, { "id": "quality", "options": ["auto", "low", "medium", "high"] }, { "id": "replays", "options": ["on", "off"] }, { "id": "language", "options": ["en", "pt", "es"] }];
  Profile_2.tasks = [{ "id": "t_win", "count": "win", "goal": 1 }, { "id": "t_glass", "count": "glass", "goal": 12 }, { "id": "t_lob", "count": "lob", "goal": 8 }, { "id": "t_bandeja", "count": "bandeja", "goal": 6 }, { "id": "t_perfect", "count": "perfect", "goal": 15 }, { "id": "t_rally", "count": "rally12", "goal": 1 }, { "id": "t_drill", "count": "drill", "goal": 2 }, { "id": "t_stars", "count": "stars", "goal": 4 }, { "id": "t_chiquita", "count": "chiquita", "goal": 5 }, { "id": "t_volley", "count": "volley", "goal": 20 }];
  Profile_2.badges = ["first", "win10", "glass", "x3", "x4", "contra", "rally", "cup", "reader", "reflex", "outside", "all"];
  Profile_2.new = function () {
    let settings = [];
    for (let $t86 = Profile_2.settings, $k86 = listy($t86) ? null : keysOf($t86), $n86 = ($k86 || $t86).length, $i86 = 0; $i86 < $n86; $i86++) { const _ = $k86 ? $k86[$i86] : $i86 + 1, s = $k86 ? $t86[$k86[$i86]] : $t86[$i86];
      put(settings, s.id, s.options[0]);
    }
    return { "v": Profile_2.VERSION, "xp": 0, "matches": 0, "wins": 0, "points": 0, "winners": 0, "errors": 0, "glass": 0, "longest": 0, "fastest": 0, "cups": 0, "cup": 0, "stars": [], "scores": [], "skills": [], "badges": [], "racket": L.table_clone(Racket.standard), "settings": settings, "day": 0, "counts": [], "claimed": [], "week": 0, "weekDays": [], "seen": [] };
  };
  function number(x, most) {
    return ((((L.type(x) === "number") && same(x, x)) && (x >= 0)) ? Math.min(x, most) : 0);
  }
  function numbers(x_2, most_2) {
    let out = [];
    if ((L.type(x_2) === "table")) {
      for (let $t87 = x_2, $k87 = listy($t87) ? null : keysOf($t87), $n87 = ($k87 || $t87).length, $i87 = 0; $i87 < $n87; $i87++) { const k = $k87 ? $k87[$i87] : $i87 + 1, n = $k87 ? $t87[$k87[$i87]] : $t87[$i87];
        if (((L.type(k) === "string") && (len(k) < 24))) {
          put(out, k, number(n, most_2));
        }
      }
    }
    return out;
  }
  function flags(x_3) {
    let out_2 = [];
    if ((L.type(x_3) === "table")) {
      for (let $t88 = x_3, $k88 = listy($t88) ? null : keysOf($t88), $n88 = ($k88 || $t88).length, $i88 = 0; $i88 < $n88; $i88++) { const k_2 = $k88 ? $k88[$i88] : $i88 + 1, n_2 = $k88 ? $t88[$k88[$i88]] : $t88[$i88];
        if ((((L.type(k_2) === "string") && (len(k_2) < 24)) && (n_2 === true))) {
          put(out_2, k_2, true);
        }
      }
    }
    return out_2;
  }
  Profile_2.need = function (level) {
    return add(60, mul(35, level));
  };
  Profile_2.level = function (xp) {
    let level_2 = 1, left = xp;
    while (((level_2 < 60) && (left >= Profile_2.need(level_2)))) {
      left = sub(left, Profile_2.need(level_2));
      level_2 = add(level_2, 1);
    }
    return [level_2, left, Profile_2.need(level_2)];
  };
  Profile_2.clean = function (raw) {
    let p = Profile_2.new();
    if ((L.type(raw) !== "table")) {
      return p;
    }
    let r = raw;
    for (let $t89 = ["xp", "matches", "wins", "points", "winners", "errors", "glass", "longest", "fastest", "cups", "day", "week"], $k89 = listy($t89) ? null : keysOf($t89), $n89 = ($k89 || $t89).length, $i89 = 0; $i89 < $n89; $i89++) { const __2 = $k89 ? $k89[$i89] : $i89 + 1, k_3 = $k89 ? $t89[$k89[$i89]] : $t89[$i89];
      put(p, k_3, Math.floor(number(get(r, k_3), 100000000)));
    }
    p.cup = Math.min(2, Math.floor(number(r.cup, 2)));
    { const $r = [numbers(r.stars, 3), numbers(r.scores, 100000), numbers(r.skills, 100), numbers(r.counts, 100000)]; p.stars = $r[0]; p.scores = $r[1]; p.skills = $r[2]; p.counts = $r[3]; }
    { const $r = [flags(r.badges), flags(r.claimed), flags(r.weekDays), flags(r.seen)]; p.badges = $r[0]; p.claimed = $r[1]; p.weekDays = $r[2]; p.seen = $r[3]; }
    for (let $t90 = Profile_2.settings, $k90 = listy($t90) ? null : keysOf($t90), $n90 = ($k90 || $t90).length, $i90 = 0; $i90 < $n90; $i90++) { const __3 = $k90 ? $k90[$i90] : $i90 + 1, s_2 = $k90 ? $t90[$k90[$i90]] : $t90[$i90];
      let want = ((L.type(r.settings) === "table") ? get(r.settings, s_2.id) : undefined);
      for (let $t91 = s_2.options, $k91 = listy($t91) ? null : keysOf($t91), $n91 = ($k91 || $t91).length, $i91 = 0; $i91 < $n91; $i91++) { const __4 = $k91 ? $k91[$i91] : $i91 + 1, o = $k91 ? $t91[$k91[$i91]] : $t91[$i91];
        if (same(o, want)) {
          put(p.settings, s_2.id, o);
        }
      }
    }
    let level_3 = Profile_2.level(p.xp)[0];
    p.racket = Racket.clean(r.racket, level_3);
    return p;
  };
  Profile_2.today = function (p_2, day) {
    if (!same(p_2.day, day)) {
      { const $r = [day, [], []]; p_2.day = $r[0]; p_2.counts = $r[1]; p_2.claimed = $r[2]; }
    }
    let week = fdiv((add(day, 3)), 7);
    if (!same(p_2.week, week)) {
      { const $r = [week, []]; p_2.week = $r[0]; p_2.weekDays = $r[1]; }
    }
  };
  Profile_2.daily = function (day_2) {
    let list = [], used = [], seed = add(mul(day_2, 7919), 17);
    while ((len(list) < 3)) {
      seed = mod((mul(seed, 48271)), 2147483647);
      let t = get(Profile_2.tasks, add(mod(seed, len(Profile_2.tasks)), 1));
      if (!truthy(get(used, t.id))) {
        put(used, t.id, true);
        list.push(t);
      }
    }
    return list;
  };
  function badge(p_3, id, news) {
    if (!truthy(get(p_3.badges, id))) {
      put(p_3.badges, id, true);
      news.push({ "kind": "badge", "id": id });
    }
  }
  function count(p_4, id_2, n_3) {
    put(p_4.counts, id_2, add(((truthy(L.t = get(p_4.counts, id_2)) ? L.t : 0)), n_3));
  }
  function earn(p_5, xp_2, news_2) {
    let before = Profile_2.level(p_5.xp)[0];
    p_5.xp = add(p_5.xp, Math.floor(xp_2));
    let after = Profile_2.level(p_5.xp)[0];
    if ((xp_2 > 0)) {
      news_2.push({ "kind": "xp", "amount": Math.floor(xp_2) });
    }
    for (let level_4 = add(before, 1), $e92 = after; level_4 <= $e92; level_4 += 1) {
      let opened = [];
      for (let $t93 = Racket.parts, $k93 = listy($t93) ? null : keysOf($t93), $n93 = ($k93 || $t93).length, $i93 = 0; $i93 < $n93; $i93++) { const __5 = $k93 ? $k93[$i93] : $i93 + 1, part = $k93 ? $t93[$k93[$i93]] : $t93[$i93];
        for (let $t94 = part.options, $k94 = listy($t94) ? null : keysOf($t94), $n94 = ($k94 || $t94).length, $i94 = 0; $i94 < $n94; $i94++) { const __6 = $k94 ? $k94[$i94] : $i94 + 1, o_2 = $k94 ? $t94[$k94[$i94]] : $t94[$i94];
          if (same(o_2.level, level_4)) {
            opened.push(o_2.id);
          }
        }
      }
      news_2.push({ "kind": "level", "level": level_4, "opened": opened });
    }
  }
  function finishTasks(p_6, news_3) {
    for (let $t95 = Profile_2.daily(p_6.day), $k95 = listy($t95) ? null : keysOf($t95), $n95 = ($k95 || $t95).length, $i95 = 0; $i95 < $n95; $i95++) { const __7 = $k95 ? $k95[$i95] : $i95 + 1, t_2 = $k95 ? $t95[$k95[$i95]] : $t95[$i95];
      if ((!truthy(get(p_6.claimed, t_2.id)) && (((truthy(L.t = get(p_6.counts, t_2.count)) ? L.t : 0)) >= t_2.goal))) {
        put(p_6.claimed, t_2.id, true);
        news_3.push({ "kind": "task", "id": t_2.id });
        earn(p_6, 40, news_3);
      }
    }
  }
  function played(p_7, news_4) {
    let key = (str("d") + str((mod(p_7.day, 7))));
    if (!truthy(get(p_7.weekDays, key))) {
      put(p_7.weekDays, key, true);
      let n_4 = 0;
      for (let $t96 = p_7.weekDays, $k96 = listy($t96) ? null : keysOf($t96), $n96 = ($k96 || $t96).length, $i96 = 0; $i96 < $n96; $i96++) { const __8 = $k96 ? $k96[$i96] : $i96 + 1;
        n_4 = add(n_4, 1);
      }
      if ((n_4 === 2)) {
        news_4.push({ "kind": "week" });
        earn(p_7, 80, news_4);
      }
    }
  }
  Profile_2.match = function (p_8, s_3, r_2) {
    let news_5 = [];
    p_8.matches = add(p_8.matches, 1);
    p_8.points = add(p_8.points, r_2.points);
    p_8.winners = add(p_8.winners, s_3.winners);
    p_8.errors = add(p_8.errors, s_3.errors);
    p_8.glass = add(p_8.glass, s_3.glass);
    p_8.longest = Math.max(p_8.longest, r_2.longest);
    p_8.fastest = Math.max(p_8.fastest, Math.floor(mul(s_3.best, 3.6)));
    count(p_8, "glass", s_3.glass);
    count(p_8, "perfect", r_2.perfect);
    count(p_8, "volley", add(((truthy(L.t = s_3.kinds.volley) ? L.t : 0)), ((truthy(L.t = s_3.kinds.block) ? L.t : 0))));
    count(p_8, "lob", (truthy(L.t = s_3.kinds.lob) ? L.t : 0));
    count(p_8, "bandeja", (truthy(L.t = s_3.kinds.bandeja) ? L.t : 0));
    count(p_8, "chiquita", (truthy(L.t = s_3.kinds.chiquita) ? L.t : 0));
    if ((r_2.longest >= 12)) {
      count(p_8, "rally12", 1);
    }
    if (truthy(r_2.won)) {
      p_8.wins = add(p_8.wins, 1);
      count(p_8, "win", 1);
    }
    badge(p_8, "first", news_5);
    if ((p_8.wins >= 10)) {
      badge(p_8, "win10", news_5);
    }
    if ((p_8.glass >= 200)) {
      badge(p_8, "glass", news_5);
    }
    if ((r_2.longest >= 25)) {
      badge(p_8, "rally", news_5);
    }
    if ((((truthy(L.t = s_3.kinds.recovery) ? L.t : 0)) > 0)) {
      badge(p_8, "outside", news_5);
    }
    for (let $t97 = ["x3", "x4"], $k97 = listy($t97) ? null : keysOf($t97), $n97 = ($k97 || $t97).length, $i97 = 0; $i97 < $n97; $i97++) { const __9 = $k97 ? $k97[$i97] : $i97 + 1, k_4 = $k97 ? $t97[$k97[$i97]] : $t97[$i97];
      if (truthy(((truthy(L.t = r_2.wonWith) ? get(r_2.wonWith, k_4) : L.t)))) {
        badge(p_8, k_4, news_5);
      }
    }
    if (truthy((truthy(L.t = r_2.wonWith) ? r_2.wonWith.contrapared : L.t))) {
      badge(p_8, "contra", news_5);
    }
    if (truthy(r_2.cup)) {
      p_8.cups = add(p_8.cups, 1);
      badge(p_8, "cup", news_5);
    }
    played(p_8, news_5);
    earn(p_8, add(add(add(25, Math.min(60, mul(r_2.points, 2))), ((truthy(r_2.won) ? mul(15, r_2.level) : 0))), ((truthy(r_2.cup) ? 100 : 0))), news_5);
    finishTasks(p_8, news_5);
    return news_5;
  };
  Profile_2.drill = function (p_9, d) {
    let news_6 = [];
    let before_2 = (truthy(L.t = get(p_9.stars, d.id)) ? L.t : 0);
    if ((d.stars > before_2)) {
      put(p_9.stars, d.id, d.stars);
    } else if (!truthy(get(p_9.stars, d.id))) {
      put(p_9.stars, d.id, 0);
    }
    if ((d.score > ((truthy(L.t = get(p_9.scores, d.id)) ? L.t : 0)))) {
      put(p_9.scores, d.id, d.score);
      if (((before_2 > 0) || (d.max === 0))) {
        news_6.push({ "kind": "record", "id": d.id, "score": d.score });
      }
    }
    let old = get(p_9.skills, d.skill);
    if ((d.skill !== "rally")) {
      put(p_9.skills, d.skill, (truthy(old) ? Math.floor(add(add(mul(old, 0.7), mul(d.rating, 0.3)), 0.5)) : d.rating));
    }
    count(p_9, "drill", 1);
    count(p_9, "stars", d.stars);
    if (((((truthy(L.t = p_9.stars.read1) ? L.t : 0)) >= 3) && (((truthy(L.t = p_9.stars.read2) ? L.t : 0)) >= 3))) {
      badge(p_9, "reader", news_6);
    }
    if (((d.id === "reflex") && (d.score >= 30))) {
      badge(p_9, "reflex", news_6);
    }
    let all = true;
    for (let $t98 = Drills.list, $k98 = listy($t98) ? null : keysOf($t98), $n98 = ($k98 || $t98).length, $i98 = 0; $i98 < $n98; $i98++) { const __10 = $k98 ? $k98[$i98] : $i98 + 1, x_4 = $k98 ? $t98[$k98[$i98]] : $t98[$i98];
      if (!truthy(get(p_9.stars, x_4.id))) {
        all = false;
      }
    }
    if (truthy(all)) {
      badge(p_9, "all", news_6);
    }
    played(p_9, news_6);
    earn(p_9, add(12, mul(10, d.stars)), news_6);
    finishTasks(p_9, news_6);
    return news_6;
  };
  Profile_2.plan = function (p_10) {
    let list_2 = [];
    for (let $t99 = Drills.skills, $k99 = listy($t99) ? null : keysOf($t99), $n99 = ($k99 || $t99).length, $i99 = 0; $i99 < $n99; $i99++) { const i = $k99 ? $k99[$i99] : $i99 + 1, s_4 = $k99 ? $t99[$k99[$i99]] : $t99[$i99];
      list_2.push({ "skill": s_4, "rating": (truthy(L.t = get(p_10.skills, s_4)) ? L.t : (add(30, i))), "at": i });
    }
    L.table_sort(list_2, function (a, b) {
      return (same(a.rating, b.rating) ? (a.at < b.at) : (a.rating < b.rating));
    });
    let level_5 = Profile_2.level(p_10.xp)[0];
    let out_3 = [];
    for (let i_2 = 1, $e100 = 4; i_2 <= $e100; i_2 += 1) {
      let pick = "", stars = 9;
      for (let $t101 = Drills.list, $k101 = listy($t101) ? null : keysOf($t101), $n101 = ($k101 || $t101).length, $i101 = 0; $i101 < $n101; $i101++) { const __11 = $k101 ? $k101[$i101] : $i101 + 1, d_2 = $k101 ? $t101[$k101[$i101]] : $t101[$i101];
        let s_5 = (truthy(L.t = get(p_10.stars, d_2.id)) ? L.t : 0);
        if (((same(d_2.skill, get(list_2, i_2).skill) && (d_2.level <= add(1, fdiv(level_5, 3)))) && (s_5 < stars))) {
          { const $r = [d_2.id, s_5]; pick = $r[0]; stars = $r[1]; }
        }
      }
      if (((pick !== "") && (pick !== "reflex"))) {
        out_3.push(pick);
      }
    }
    out_3.push("reflex");
    return out_3;
  };
  return Profile_2;
})();

export const Venues = (() => {
  let Venues_2 = [];
  let rng = 7;
  function r() {
    rng = mod((mul(rng, 48271)), 2147483647);
    return div(rng, 2147483647);
  }
  function rgb(hex) {
    return [div((fdiv(hex, 65536)), 255), div((mod((fdiv(hex, 256)), 256)), 255), div((mod(hex, 256)), 255)];
  }
  let standIn = false;
  let props = [];
  function builder() {
    let list = [];
    props = [];
    function add_(kind, x, y, z, w, h, d, yaw, color, material) {
      let s = [kind, x, y, z, w, h, d, yaw, rgb(color), material];
      if (truthy(standIn)) {
        s[10] = true;
      }
      list.push(s);
    }
    return [add_, list, props];
  }
  function prop(name_, x_2, y_2, z_2, yaw_2, size, color_2, simple) {
    props.push([name_, x_2, y_2, z_2, yaw_2, size, rgb(color_2)]);
    if (truthy(simple)) {
      standIn = true;
      simple();
      standIn = false;
    }
  }
  function floodlights(add__2, x_3, height, color_3) {
    for (let $t102 = [(-1), 1], $k102 = listy($t102) ? null : keysOf($t102), $n102 = ($k102 || $t102).length, $i102 = 0; $i102 < $n102; $i102++) { const _ = $k102 ? $k102[$i102] : $i102 + 1, sx = $k102 ? $t102[$k102[$i102]] : $t102[$i102];
      for (let $t103 = [(-1), 1], $k103 = listy($t103) ? null : keysOf($t103), $n103 = ($k103 || $t103).length, $i103 = 0; $i103 < $n103; $i103++) { const __2 = $k103 ? $k103[$i103] : $i103 + 1, sz = $k103 ? $t103[$k103[$i103]] : $t103[$i103];
        prop("mast", mul(sx, x_3), 0, mul(sz, 6), ((sx > 0) ? 180 : 0), div(height, 6.4), color_3, function () {
          add__2("cyl", mul(sx, x_3), div(height, 2), mul(sz, 6), 0.16, height, 0.16, 0, color_3, "metal");
          add__2("box", mul(sx, (sub(x_3, 0.5))), add(height, 0.05), mul(sz, 6), 1.1, 0.12, 0.3, 0, color_3, "metal");
          add__2("box", mul(sx, (sub(x_3, 0.9))), sub(height, 0.05), mul(sz, 6), 0.7, 0.1, 0.9, 0, 16774877, "glow");
        });
      }
    }
  }
  function plant(add__3, x_4, z_3, size_2) {
    prop("plant", x_4, 0, z_3, mod((add(mul(x_4, 53), mul(z_3, 31))), 360), size_2, 12146746, function () {
      add__3("cyl", x_4, mul(0.3, size_2), z_3, mul(0.55, size_2), mul(0.6, size_2), mul(0.55, size_2), 0, 12146746, "matte");
      for (let i = 0, $e104 = 4; i <= $e104; i += 1) {
        let a = add(mul(i, 1.257), x_4);
        add__3("ball", add(x_4, mul(mul(Math.cos(a), 0.22), size_2)), mul((add(0.95, mul(0.12, (mod(i, 3))))), size_2), add(z_3, mul(mul(Math.sin(a), 0.22), size_2)), mul(0.5, size_2), mul(0.75, size_2), mul(0.5, size_2), 0, ((mod(i, 2) === 0) ? 3112271 : 3970144), "leaf");
      }
    });
  }
  function bench(add__4, x_5, z_4, yaw_3, color_4) {
    let long = (yaw_3 === 0);
    prop("bench", x_5, 0, z_4, yaw_3, 1, color_4, function () {
      add__4("box", x_5, 0.45, z_4, (truthy(long) ? 2.2 : 0.5), 0.09, (truthy(long) ? 0.5 : 2.2), 0, color_4, "wood");
      for (let $t105 = [(-0.8), 0.8], $k105 = listy($t105) ? null : keysOf($t105), $n105 = ($k105 || $t105).length, $i105 = 0; $i105 < $n105; $i105++) { const __3 = $k105 ? $k105[$i105] : $i105 + 1, e = $k105 ? $t105[$k105[$i105]] : $t105[$i105];
        add__4("box", add(x_5, ((truthy(long) ? e : 0))), 0.21, add(z_4, ((truthy(long) ? 0 : e))), 0.12, 0.42, 0.12, 0, 2831424, "metal");
      }
    });
    prop("bag", add(x_5, ((truthy(long) ? 0.6 : 0))), 0.5, add(z_4, ((truthy(long) ? 0 : 0.6))), add(yaw_3, 8), 1, ((x_5 > 0) ? 14964526 : 1871047));
    prop("bottle", add(x_5, ((truthy(long) ? (-0.5) : 0.05))), 0.5, add(z_4, ((truthy(long) ? 0 : (-0.5)))), 0, 1, 5883890);
  }
  function sofa(add__5, x_6, y_3, z_5, wide, yaw_4, color_5) {
    prop("sofa", x_6, y_3, z_5, yaw_4, div(wide, 2.6), color_5, function () {
      let side = (Math.abs(Math.sin(L.math_rad(yaw_4))) > 0.5);
      let dir = (truthy(side) ? Math.sin(L.math_rad(yaw_4)) : Math.cos(L.math_rad(yaw_4)));
      add__5("box", x_6, add(y_3, 0.28), z_5, (truthy(side) ? 0.95 : wide), 0.48, (truthy(side) ? wide : 0.95), 0, color_5, "fabric");
      add__5("box", add(x_6, ((truthy(side) ? mul(dir, 0.42) : 0))), add(y_3, 0.7), add(z_5, ((truthy(side) ? 0 : mul(dir, 0.42)))), (truthy(side) ? 0.24 : wide), 0.62, (truthy(side) ? wide : 0.24), 0, color_5, "fabric");
    });
  }
  function stool(add__6, x_7, z_6, color_6) {
    prop("stool", x_7, 0, z_6, 0, 1, color_6, function () {
      add__6("cyl", x_7, 0.38, z_6, 0.4, 0.76, 0.4, 0, color_6, "matte");
    });
  }
  function low(add__7, x_8, z_7, color_7) {
    prop("table", x_8, 0, z_7, 0, 1, color_7, function () {
      add__7("cyl", x_8, 0.25, z_7, 0.9, 0.5, 0.9, 0, color_7, "matte");
    });
  }
  function club() {
    let [add__8, list_2, things] = builder();
    let W = 19, L_ = 17, H = 9;
    for (let $t106 = [(-1), 1], $k106 = listy($t106) ? null : keysOf($t106), $n106 = ($k106 || $t106).length, $i106 = 0; $i106 < $n106; $i106++) { const __4 = $k106 ? $k106[$i106] : $i106 + 1, s_2 = $k106 ? $t106[$k106[$i106]] : $t106[$i106];
      add__8("box", mul(s_2, W), div(H, 2), 0, 0.3, H, mul(L_, 2), 0, 15984595, "matte");
      add__8("box", mul(s_2, (sub(W, 0.17))), 1.3, 0, 0.06, 2.6, mul(L_, 2), 0, 14964526, "matte");
      add__8("box", mul(s_2, (sub(W, 0.2))), 2.68, 0, 0.08, 0.16, mul(L_, 2), 0, 1192269, "matte");
      add__8("box", 0, div(H, 2), mul(s_2, L_), mul(W, 2), H, 0.3, 0, ((s_2 < 0) ? 1192269 : 15984595), "matte");
    }
    for (let i_2 = 0, $e107 = 8; i_2 <= $e107; i_2 += 1) {
      let t = div(i_2, 8);
      add__8("ball", add((-9), mul(18, t)), add(2.2, mul(3.6, Math.abs(Math.sin(mul(t, 7.2))))), add(neg(L_), 0.25), add(0.34, mul(0.5, t)), add(0.34, mul(0.5, t)), 0.12, 0, ((i_2 === 8) ? 14221118 : 16183266), "matte");
    }
    add__8("cyl", 11.5, 5, add(neg(L_), 0.2), 4.6, 0.1, 4.6, 90, 14964526, "disc");
    for (let i_3 = (-4), $e108 = 4; i_3 <= $e108; i_3 += 1) {
      add__8("box", 0, sub(H, 0.25), mul(i_3, 3.9), mul(W, 2), 0.45, 0.3, 0, 12158034, "wood");
    }
    add__8("box", 0, add(H, 0.1), 0, mul(W, 2), 0.2, mul(L_, 2), 0, 15325631, "wood");
    for (let $t109 = [(-6.4), 6.4], $k109 = listy($t109) ? null : keysOf($t109), $n109 = ($k109 || $t109).length, $i109 = 0; $i109 < $n109; $i109++) { const __5 = $k109 ? $k109[$i109] : $i109 + 1, x_9 = $k109 ? $t109[$k109[$i109]] : $t109[$i109];
      for (let i_4 = (-2), $e110 = 2; i_4 <= $e110; i_4 += 1) {
        add__8("box", x_9, sub(H, 1.15), mul(i_4, 5.2), 0.35, 0.08, 3.6, 0, 16775920, "glow");
        add__8("box", x_9, sub(H, 1.06), mul(i_4, 5.2), 0.45, 0.1, 3.7, 0, 2831424, "metal");
      }
    }
    add__8("box", 16.6, 0.55, (-8), 1, 1.1, 6, 0, 12158034, "wood");
    add__8("box", 16.6, 1.13, (-8), 1.2, 0.07, 6.2, 0, 1192269, "matte");
    for (let i_5 = 0, $e111 = 3; i_5 <= $e111; i_5 += 1) {
      stool(add__8, 15.4, add((-10.2), mul(i_5, 1.45)), 14964526);
    }
    prop("coffee", 16.7, 1.17, (-6.2), 90, 1, 14212578);
    for (let i_6 = 0, $e112 = 2; i_6 <= $e112; i_6 += 1) {
      prop("pendant", 16.4, 5.4, add((-10), mul(i_6, 2)), 0, 1, 1192269);
      prop("glassware", 16.5, 1.17, add((-10.3), mul(i_6, 0.7)), 0, 1, 5883890);
    }
    for (let i_7 = 0, $e113 = 5; i_7 <= $e113; i_7 += 1) {
      add__8("box", 18.3, add(2.2, mul((mod(i_7, 2)), 0.55)), add((-10.4), mul(i_7, 0.95)), 0.35, add(0.36, mul(0.1, (mod(i_7, 3)))), 0.3, 0, get(([14221118, 14964526, 16183266]), add(mod(i_7, 3), 1)), "matte");
    }
    for (let $t114 = [4, 9], $k114 = listy($t114) ? null : keysOf($t114), $n114 = ($k114 || $t114).length, $i114 = 0; $i114 < $n114; $i114++) { const __6 = $k114 ? $k114[$i114] : $i114 + 1, z_8 = $k114 ? $t114[$k114[$i114]] : $t114[$i114];
      sofa(add__8, 16.4, 0, z_8, 2.8, 90, 1871047);
      low(add__8, 14.8, z_8, 16183266);
    }
    for (let $t115 = [[17.6, 1], [17.6, 12.6], [(-17.6), (-14)], [(-17.6), 14], [17.6, (-14.6)]], $k115 = listy($t115) ? null : keysOf($t115), $n115 = ($k115 || $t115).length, $i115 = 0; $i115 < $n115; $i115++) { const __7 = $k115 ? $k115[$i115] : $i115 + 1, p = $k115 ? $t115[$k115[$i115]] : $t115[$i115];
      plant(add__8, p[0], p[1], 1.25);
    }
    for (let i_8 = 0, $e116 = 6; i_8 <= $e116; i_8 += 1) {
      let paint = get(([14964526, 1871047, 14221118, 1192269]), add(mod(i_8, 4), 1));
      prop("wallracket", add(neg(W), 0.35), 4.4, add((-7.5), mul(i_8, 2.5)), 90, 3.6, paint, function () {
        add__8("ball", add(neg(W), 0.35), 4.6, add((-7.5), mul(i_8, 2.5)), 0.1, 1, 0.8, 0, paint, "matte");
        add__8("box", add(neg(W), 0.35), 3.9, add((-7.5), mul(i_8, 2.5)), 0.08, 0.5, 0.12, 0, 2831424, "matte");
      });
    }
    bench(add__8, (-7.2), 0, 90, 12158034);
    bench(add__8, 7.2, 3.2, 90, 12158034);
    return { "id": "club", "shapes": list_2, "props": things, "turf": rgb(2060210), "floor": rgb(9344925), "frame": rgb(1779251), "sky": rgb(15327958), "horizon": rgb(15985369), "sunAt": [0.25, 1, 0.3], "sun": rgb(16774370), "sunPower": 1.5, "fill": 1.45, "haze": 0.0008, "clock": 13, "lamps": [[(-6.4), 7.6, (-5.2)], [(-6.4), 7.6, 5.2], [6.4, 7.6, (-5.2)], [6.4, 7.6, 5.2]], "indoor": true, "crowd": 0, "sea": false };
  }
  function palm(add__9, x_10, z_9, h_2) {
    prop("palm", x_10, 0, z_9, mod((add(mul(x_10, 71), mul(z_9, 37))), 360), div(h_2, 8), 9069122, function () {
      for (let i_9 = 0, $e117 = 4; i_9 <= $e117; i_9 += 1) {
        add__9("cyl", add(x_10, mul(mul(mul(0.12, i_9), i_9), 0.35)), div(mul(h_2, (add(i_9, 0.5))), 5), z_9, sub(0.34, mul(0.03, i_9)), add(div(h_2, 5), 0.08), sub(0.34, mul(0.03, i_9)), 0, ((mod(i_9, 2) === 0) ? 9069122 : 8083001), "wood");
      }
      let tx = add(add(x_10, mul(mul(0.12, 16), 0.35)), 0.1);
      for (let i_10 = 0, $e118 = 8; i_10 <= $e118; i_10 += 1) {
        let a_2 = mul(i_10, 40);
        let c = Math.cos(L.math_rad(a_2)), s_3 = Math.sin(L.math_rad(a_2));
        add__9("ball", add(tx, mul(c, 1)), add(h_2, 0.12), sub(z_9, mul(s_3, 1)), 2.2, 0.16, 0.55, a_2, ((mod(i_10, 2) === 0) ? 4161355 : 3107653), "leaf");
        add__9("ball", add(tx, mul(c, 2)), sub(h_2, 0.35), sub(z_9, mul(s_3, 2)), 1.3, 0.14, 0.42, a_2, 3634506, "leaf");
      }
    });
  }
  function sunset() {
    let [add__10, list_3, things_2] = builder();
    add__10("box", 0, (-0.22), 0, 34, 0.3, 40, 0, 14267530, "concrete");
    add__10("box", 0, (-0.7), 0, 60, 0.8, 70, 0, 14925196, "matte");
    for (let $t119 = [(-1), 1], $k119 = listy($t119) ? null : keysOf($t119), $n119 = ($k119 || $t119).length, $i119 = 0; $i119 < $n119; $i119++) { const __8 = $k119 ? $k119[$i119] : $i119 + 1, s_4 = $k119 ? $t119[$k119[$i119]] : $t119[$i119];
      add__10("box", mul(s_4, 16.5), 0.45, 0, 0.4, 0.9, 38, 0, 16248804, "matte");
      add__10("box", mul(s_4, 16.5), 1.15, 0, 0.9, 0.7, 36, 0, 4885074, "leaf");
    }
    add__10("box", 0, 0.45, 19.5, 33, 0.9, 0.4, 0, 16248804, "matte");
    add__10("box", 0, 2, 25, 20, 4, 6, 0, 16248804, "matte");
    add__10("box", 0, 4.15, 25, 21.4, 0.3, 7.4, 0, 13000764, "matte");
    for (let i_11 = (-3), $e120 = 3; i_11 <= $e120; i_11 += 1) {
      add__10("box", mul(i_11, 2.7), 1.5, 21.95, 1.6, 2.4, 0.08, 0, 16767392, "glow");
      add__10("box", mul(i_11, 2.7), 2.78, 21.9, 1.9, 0.14, 0.2, 0, 13000764, "matte");
    }
    for (let $t121 = [[12.6, (-9)], [12.9, (-2)], [12.6, 6], [(-12.6), 9], [(-12.9), 1.5]], $k121 = listy($t121) ? null : keysOf($t121), $n121 = ($k121 || $t121).length, $i121 = 0; $i121 < $n121; $i121++) { const __9 = $k121 ? $k121[$i121] : $i121 + 1, p_2 = $k121 ? $t121[$k121[$i121]] : $t121[$i121];
      let cloth = ((p_2[1] > 0) ? 14964526 : 15906116);
      prop("umbrella", p_2[0], 0, p_2[1], mul(p_2[1], 20), 1, cloth, function () {
        add__10("cyl", p_2[0], 1.2, p_2[1], 0.08, 2.4, 0.08, 0, 16248804, "metal");
        add__10("cone", p_2[0], 2.55, p_2[1], 2.9, 0.75, 2.9, 0, cloth, "fabric");
        add__10("cyl", p_2[0], 0.4, p_2[1], 0.9, 0.8, 0.9, 0, 12158034, "wood");
      });
      for (let $t122 = [(-1), 1], $k122 = listy($t122) ? null : keysOf($t122), $n122 = ($k122 || $t122).length, $i122 = 0; $i122 < $n122; $i122++) { const __10 = $k122 ? $k122[$i122] : $i122 + 1, e_2 = $k122 ? $t122[$k122[$i122]] : $t122[$i122];
        prop("chair", add(p_2[0], mul(e_2, 0.95)), 0, add(p_2[1], 0.2), add(mul(e_2, 90), 6), 1, 1871047, function () {
          add__10("cyl", add(p_2[0], mul(e_2, 0.95)), 0.24, add(p_2[1], 0.2), 0.42, 0.48, 0.42, 0, 1871047, "fabric");
        });
      }
    }
    for (let $t123 = [[(-14.8), (-15), 7.6], [(-11), (-18), 9], [13.6, (-17), 8.4], [15.2, (-11.5), 7], [9, (-20), 10], [(-15.2), 13, 7.4], [14.8, 13.5, 8]], $k123 = listy($t123) ? null : keysOf($t123), $n123 = ($k123 || $t123).length, $i123 = 0; $i123 < $n123; $i123++) { const __11 = $k123 ? $k123[$i123] : $i123 + 1, p_3 = $k123 ? $t123[$k123[$i123]] : $t123[$i123];
      palm(add__10, p_3[0], p_3[1], p_3[2]);
    }
    add__10("ball", (-95), (-4), (-150), 130, 34, 60, 0, 10116963, "matte");
    add__10("ball", (-40), (-5), (-185), 90, 24, 50, 0, 11563114, "matte");
    add__10("ball", 120, (-5), (-170), 110, 26, 50, 0, 11036778, "matte");
    for (let $t124 = [[22, (-95)], [38, (-120)], [(-18), (-110)]], $k124 = listy($t124) ? null : keysOf($t124), $n124 = ($k124 || $t124).length, $i124 = 0; $i124 < $n124; $i124++) { const __12 = $k124 ? $k124[$i124] : $i124 + 1, p_4 = $k124 ? $t124[$k124[$i124]] : $t124[$i124];
      prop("boat", p_4[0], (-0.5), p_4[1], mod(mul(p_4[0], 9), 40), 1, 16248804, function () {
        add__10("ball", p_4[0], (-0.2), p_4[1], 5, 1.1, 1.7, 0, 16248804, "matte");
        add__10("cone", add(p_4[0], 0.3), 3.4, p_4[1], 2.8, 6.4, 0.2, 0, 16774370, "matte");
      });
    }
    floodlights(add__10, 6.6, 6.4, 2831424);
    bench(add__10, 7.4, 0, 90, 12158034);
    bench(add__10, (-7.4), 3, 90, 12158034);
    return { "id": "sunset", "shapes": list_3, "props": things_2, "turf": rgb(2785208), "floor": rgb(13608572), "frame": rgb(2308170), "sky": rgb(5926832), "horizon": rgb(16757626), "sunAt": [(-0.55), 0.3, (-0.85)], "sun": rgb(16760710), "sunPower": 2.6, "fill": 1.15, "haze": 0.0022, "clock": 17.7, "lamps": [], "indoor": false, "crowd": 0, "sea": true };
  }
  function rooftop() {
    let [add__11, list_4, things_3] = builder();
    add__11("box", 0, (-0.35), 0, 30, 0.6, 32, 0, 4869987, "concrete");
    add__11("box", 0, (-30.6), 0, 30, 60, 32, 0, 3752026, "concrete");
    for (let i_12 = (-7), $e125 = 7; i_12 <= $e125; i_12 += 1) {
      add__11("box", mul(i_12, 2), (-0.04), 12.6, 1.94, 0.06, 6.6, 0, ((mod(i_12, 2) === 0) ? 10251077 : 11040336), "wood");
    }
    for (let $t126 = [(-1), 1], $k126 = listy($t126) ? null : keysOf($t126), $n126 = ($k126 || $t126).length, $i126 = 0; $i126 < $n126; $i126++) { const __13 = $k126 ? $k126[$i126] : $i126 + 1, s_5 = $k126 ? $t126[$k126[$i126]] : $t126[$i126];
      add__11("box", mul(s_5, 14.8), 0.3, 0, 0.4, 0.7, 32, 0, 5988728, "concrete");
      add__11("box", mul(s_5, 14.6), 0.7, 0, 0.05, 0.05, 31, 0, 16758629, "glow");
      add__11("box", 0, 0.3, mul(s_5, 15.8), 30, 0.7, 0.4, 0, 5988728, "concrete");
      add__11("box", 0, 0.7, mul(s_5, 15.6), 29, 0.05, 0.05, 0, 16758629, "glow");
    }
    for (let $t127 = [(-11), 11], $k127 = listy($t127) ? null : keysOf($t127), $n127 = ($k127 || $t127).length, $i127 = 0; $i127 < $n127; $i127++) { const __14 = $k127 ? $k127[$i127] : $i127 + 1, x_11 = $k127 ? $t127[$k127[$i127]] : $t127[$i127];
      for (let i_13 = 0, $e128 = 1; i_13 <= $e128; i_13 += 1) {
        add__11("cyl", x_11, 1.9, add((-13), mul(i_13, 26)), 0.09, 3.8, 0.09, 0, 2831424, "metal");
      }
      for (let i_14 = 0, $e129 = 18; i_14 <= $e129; i_14 += 1) {
        let t_2 = div(i_14, 18);
        add__11("ball", x_11, sub(3.75, mul(mul(mul(1.1, 4), t_2), (sub(1, t_2)))), add((-13), mul(26, t_2)), 0.16, 0.2, 0.16, 0, 16765834, "glow");
      }
      prop("cable", x_11, 3.85, 0, 0, 1, 2106940);
    }
    for (let $t130 = [11, 14], $k130 = listy($t130) ? null : keysOf($t130), $n130 = ($k130 || $t130).length, $i130 = 0; $i130 < $n130; $i130++) { const __15 = $k130 ? $k130[$i130] : $i130 + 1, z_10 = $k130 ? $t130[$k130[$i130]] : $t130[$i130];
      for (let $t131 = [(-8), (-4.6), 4.6, 8], $k131 = listy($t131) ? null : keysOf($t131), $n131 = ($k131 || $t131).length, $i131 = 0; $i131 < $n131; $i131++) { const __16 = $k131 ? $k131[$i131] : $i131 + 1, x_12 = $k131 ? $t131[$k131[$i131]] : $t131[$i131];
        sofa(add__11, x_12, 0, z_10, 2.6, 0, 8011629);
      }
    }
    for (let $t132 = [(-6.3), 6.3], $k132 = listy($t132) ? null : keysOf($t132), $n132 = ($k132 || $t132).length, $i132 = 0; $i132 < $n132; $i132++) { const __17 = $k132 ? $k132[$i132] : $i132 + 1, x_13 = $k132 ? $t132[$k132[$i132]] : $t132[$i132];
      low(add__11, x_13, 12.6, 16183266);
    }
    for (let i_15 = (-1), $e133 = 1; i_15 <= $e133; i_15 += 1) {
      stool(add__11, mul(i_15, 1.2), 13.3, 16740193);
      prop("glassware", mul(i_15, 1.1), 1.18, 14.4, 0, 1, 16758629);
    }
    add__11("box", 0, 0.55, 14.4, 4, 1.1, 0.9, 0, 11040336, "wood");
    add__11("box", 0, 1.14, 14.4, 4.2, 0.07, 1.1, 0, 2106940, "matte");
    add__11("box", 0, 0.4, 13.93, 3.8, 0.05, 0.04, 0, 16740193, "glow");
    for (let $t134 = [[13, (-10)], [(-13), (-6)], [13, 5], [(-13), 8]], $k134 = listy($t134) ? null : keysOf($t134), $n134 = ($k134 || $t134).length, $i134 = 0; $i134 < $n134; $i134++) { const __18 = $k134 ? $k134[$i134] : $i134 + 1, p_5 = $k134 ? $t134[$k134[$i134]] : $t134[$i134];
      add__11("box", p_5[0], 0.35, p_5[1], 1.4, 0.7, 3.4, 0, 3094094, "concrete");
      for (let i_16 = (-1), $e135 = 1; i_16 <= $e135; i_16 += 1) {
        prop("shrub", p_5[0], 0.62, add(p_5[1], i_16), add(mul(i_16, 77), mul(p_5[1], 20)), 1, 4164194, function () {
          add__11("ball", p_5[0], 0.95, add(p_5[1], i_16), 1.2, 0.8, 1.2, 0, ((i_16 === 0) ? 4164194 : 3110224), "leaf");
        });
      }
    }
    for (let $t136 = [[(-11), (-13.4)], [10.5, (-13.6)]], $k136 = listy($t136) ? null : keysOf($t136), $n136 = ($k136 || $t136).length, $i136 = 0; $i136 < $n136; $i136++) { const __19 = $k136 ? $k136[$i136] : $i136 + 1, p_6 = $k136 ? $t136[$k136[$i136]] : $t136[$i136];
      prop("vent", p_6[0], 0, p_6[1], 0, 1, 7173260, function () {
        add__11("box", p_6[0], 0.7, p_6[1], 2.4, 1.4, 1.6, 0, 7173260, "metal");
        add__11("cyl", p_6[0], 1.5, p_6[1], 1, 0.16, 1, 0, 4869987, "metal");
      });
    }
    rng = 91;
    for (let ring = 0, $e137 = 2; ring <= $e137; ring += 1) {
      let count = add(14, mul(ring, 6));
      for (let i_17 = 0, $e138 = sub(count, 1); i_17 <= $e138; i_17 += 1) {
        let a_3 = mul(mul(div((add(i_17, mul(0.35, r()))), count), 2), Math.PI);
        let far = add(add(48, mul(ring, 38)), mul(r(), 14));
        let w_2 = add(11, mul(r(), 9)), d_2 = add(11, mul(r(), 9)), h_3 = add(38, mul(r(), (add(30, mul(ring, 26)))));
        let x_14 = mul(Math.cos(a_3), far), z_11 = mul(Math.sin(a_3), far), yaw_5 = mul(Math.floor(mul(r(), 4)), 15);
        let shade = get(([2896466, 3422814, 2567498, 4014440]), add(Math.floor(mul(r(), 4)), 1));
        add__11("box", x_14, sub(div(h_3, 2), 34), z_11, w_2, h_3, d_2, yaw_5, shade, "city");
        if ((r() < 0.4)) {
          add__11("box", x_14, add(sub(h_3, 34), 1.4), z_11, mul(w_2, 0.45), 2.8, mul(d_2, 0.45), yaw_5, shade, "matte");
        }
        if ((r() < 0.25)) {
          add__11("cyl", x_14, add(sub(h_3, 34), 5), z_11, 0.3, 8, 0.3, 0, 9146541, "metal");
          add__11("ball", x_14, add(sub(h_3, 34), 9.2), z_11, 0.7, 0.7, 0.7, 0, 16732487, "glow");
        }
      }
    }
    floodlights(add__11, 6.6, 6.2, 2106940);
    bench(add__11, 7.4, 0, 90, 11040336);
    bench(add__11, (-7.4), (-3), 90, 11040336);
    return { "id": "rooftop", "shapes": list_4, "props": things_3, "turf": rgb(6963104), "floor": rgb(5067368), "frame": rgb(1317422), "sky": rgb(1317440), "horizon": rgb(14117752), "sunAt": [0.5, 0.75, 0.25], "sun": rgb(16771535), "sunPower": 1.7, "fill": 1.05, "haze": 0.0035, "clock": 18.6, "lamps": [[(-5.7), 6.1, (-6)], [(-5.7), 6.1, 6], [5.7, 6.1, (-6)], [5.7, 6.1, 6]], "indoor": false, "crowd": 0, "sea": false };
  }
  function arena() {
    let [add__12, list_5, things_4] = builder();
    rng = 33;
    let crowd = 0;
    let shirts = [14964526, 15906116, 1871047, 16183266, 3122810, 14045050, 8019920];
    function stand(x_15, z_12, along, length_, rows, dir_2) {
      for (let row = 0, $e139 = sub(rows, 1); row <= $e139; row += 1) {
        let out = mul(row, 0.95), y_4 = add(0.5, mul(row, 0.5));
        let px = ((along === "z") ? add(x_15, mul(dir_2, out)) : x_15), pz = ((along === "z") ? z_12 : add(z_12, mul(dir_2, out)));
        add__12("box", px, div(y_4, 2), pz, ((along === "z") ? 0.95 : length_), y_4, ((along === "z") ? length_ : 0.95), 0, ((mod(row, 2) === 0) ? 1845832 : 2175573), "concrete");
        let n = Math.floor(div(length_, 0.85));
        for (let i_18 = 0, $e140 = sub(n, 1); i_18 <= $e140; i_18 += 1) {
          let at = add(add(div(neg(length_), 2), 0.5), mul(i_18, 0.85));
          let sx_2 = ((along === "z") ? px : add(x_15, at)), sz_2 = ((along === "z") ? add(z_12, at) : pz);
          let face = ((along === "z") ? mul(dir_2, 90) : (((dir_2 > 0) ? 0 : 180)));
          if ((mod(Math.abs(at), 7) > 0.7)) {
            prop("seat", sx_2, y_4, sz_2, face, 1, ((mod(row, 2) === 0) ? 1858216 : 1591692));
          }
          if (((r() < 0.8) && (mod(Math.abs(at), 7) > 0.7))) {
            crowd = add(crowd, 1);
            add__12("person", sx_2, y_4, sz_2, 0.42, add(0.95, mul(r(), 0.15)), 0.3, face, get(shirts, add(Math.floor(mul(r(), 7)), 1)), "crowd");
          }
        }
      }
    }
    stand(9.6, 0, "z", 26, 6, 1);
    stand((-9.6), 0, "z", 26, 6, (-1));
    stand(0, (-14.4), "x", 16, 5, (-1));
    stand(0, 14.4, "x", 16, 5, 1);
    for (let $t141 = [(-1), 1], $k141 = listy($t141) ? null : keysOf($t141), $n141 = ($k141 || $t141).length, $i141 = 0; $i141 < $n141; $i141++) { const __20 = $k141 ? $k141[$i141] : $i141 + 1, s_6 = $k141 ? $t141[$k141[$i141]] : $t141[$i141];
      add__12("box", mul(s_6, 8.7), 0.45, 0, 0.16, 0.9, 25, 0, 990264, "matte");
      add__12("box", mul(s_6, 8.6), 0.45, 0, 0.04, 0.62, 24.6, 0, 14964526, "board");
      add__12("box", 0, 0.45, mul(s_6, 13.5), 15, 0.9, 0.16, 0, 990264, "matte");
      add__12("box", 0, 0.45, mul(s_6, 13.4), 14.6, 0.62, 0.04, 0, 14964526, "board");
    }
    for (let $t142 = [(-1), 1], $k142 = listy($t142) ? null : keysOf($t142), $n142 = ($k142 || $t142).length, $i142 = 0; $i142 < $n142; $i142++) { const __21 = $k142 ? $k142[$i142] : $i142 + 1, s_7 = $k142 ? $t142[$k142[$i142]] : $t142[$i142];
      add__12("box", mul(s_7, 6.2), 9.4, 0, 0.35, 0.35, 26, 0, 3753567, "metal");
      add__12("box", 0, 9.4, mul(s_7, 12.8), 12.8, 0.35, 0.35, 0, 3753567, "metal");
      for (let i_19 = (-3), $e143 = 3; i_19 <= $e143; i_19 += 1) {
        prop("spot", mul(s_7, 6.2), 9.2, mul(i_19, 3.6), ((s_7 > 0) ? 90 : (-90)), 1, 2106940, function () {
          add__12("box", mul(s_7, 6.2), 9.12, mul(i_19, 3.6), 0.6, 0.22, 0.6, 0, 16777215, "glow");
        });
      }
      for (let i_20 = (-1), $e144 = 1; i_20 <= $e144; i_20 += 2) {
        prop("speaker", mul(s_7, 6.2), 9, mul(i_20, 12.6), ((i_20 > 0) ? 0 : 180), 1, 988453);
        prop("tvcamera", mul(s_7, 7.6), 0, mul(i_20, 11.6), mul(s_7, (sub(90, mul(i_20, 45)))), 1, 2106940, function () {
          add__12("box", mul(s_7, 7.6), 1.4, mul(i_20, 11.6), 0.35, 0.35, 0.6, mul(mul(s_7, i_20), 45), 2106940, "metal");
          add__12("cyl", mul(s_7, 7.6), 0.6, mul(i_20, 11.6), 0.1, 1.2, 0.1, 0, 2106940, "metal");
        });
      }
    }
    add__12("box", 0, 10.9, 0, 4.4, 2, 4.4, 0, 1055280, "metal");
    for (let $t145 = [(-1), 1], $k145 = listy($t145) ? null : keysOf($t145), $n145 = ($k145 || $t145).length, $i145 = 0; $i145 < $n145; $i145++) { const __22 = $k145 ? $k145[$i145] : $i145 + 1, s_8 = $k145 ? $t145[$k145[$i145]] : $t145[$i145];
      add__12("box", mul(s_8, 2.23), 10.9, 0, 0.04, 1.7, 4.1, 0, 1871047, "board");
      add__12("box", 0, 10.9, mul(s_8, 2.23), 4.1, 1.7, 0.04, 0, 1871047, "board");
    }
    for (let $t146 = [(-1), 1], $k146 = listy($t146) ? null : keysOf($t146), $n146 = ($k146 || $t146).length, $i146 = 0; $i146 < $n146; $i146++) { const __23 = $k146 ? $k146[$i146] : $i146 + 1, s_9 = $k146 ? $t146[$k146[$i146]] : $t146[$i146];
      add__12("box", mul(s_9, 24), 7, 0, 0.4, 15, 56, 0, 791856, "matte");
      add__12("box", 0, 7, mul(s_9, 27), 48, 15, 0.4, 0, 791856, "matte");
    }
    add__12("box", 0, 14.4, 0, 48, 0.3, 54, 0, 659752, "matte");
    for (let i_21 = 0, $e147 = 5; i_21 <= $e147; i_21 += 1) {
      add__12("box", (-23.7), 9.6, add((-15), mul(i_21, 6)), 0.1, 4.6, 1.5, 0, ((mod(i_21, 2) === 0) ? 14964526 : 15906116), "fabric");
      add__12("box", 23.7, 9.6, add((-15), mul(i_21, 6)), 0.1, 4.6, 1.5, 0, ((mod(i_21, 2) === 0) ? 1871047 : 16183266), "fabric");
    }
    prop("umpire", (-7.8), 0, 0, (-90), 1, 1871047, function () {
      add__12("box", (-7.8), 1.5, 0, 0.6, 0.1, 0.6, 0, 1871047, "fabric");
      for (let $t148 = [(-0.25), 0.25], $k148 = listy($t148) ? null : keysOf($t148), $n148 = ($k148 || $t148).length, $i148 = 0; $i148 < $n148; $i148++) { const __24 = $k148 ? $k148[$i148] : $i148 + 1, a_4 = $k148 ? $t148[$k148[$i148]] : $t148[$i148];
        for (let $t149 = [(-0.25), 0.25], $k149 = listy($t149) ? null : keysOf($t149), $n149 = ($k149 || $t149).length, $i149 = 0; $i149 < $n149; $i149++) { const __25 = $k149 ? $k149[$i149] : $i149 + 1, b = $k149 ? $t149[$k149[$i149]] : $t149[$i149];
          add__12("cyl", add((-7.8), a_4), 0.75, b, 0.05, 1.5, 0.05, 0, 12174540, "metal");
        }
      }
    });
    bench(add__12, 7.3, 2.6, 90, 1871047);
    bench(add__12, 7.3, (-2.6), 90, 14964526);
    return { "id": "arena", "shapes": list_5, "props": things_4, "turf": rgb(1533616), "floor": rgb(2241628), "frame": rgb(4018312), "sky": rgb(659752), "horizon": rgb(1450570), "sunAt": [0.15, 1, 0.2], "sun": rgb(16777215), "sunPower": 2.3, "fill": 1, "haze": 0.0015, "clock": 0, "lamps": [[(-6.2), 9, (-7)], [(-6.2), 9, 7], [6.2, 9, (-7)], [6.2, 9, 7]], "indoor": true, "crowd": crowd, "sea": false };
  }
  Venues_2.order = ["club", "sunset", "rooftop", "arena"];
  let made = [];
  Venues_2.get = function (want) {
    let id = ((((want === "sunset") || (want === "rooftop")) || (want === "arena")) ? want : "club");
    if (!truthy(get(made, id))) {
      put(made, id, ((id === "sunset") ? sunset() : ((id === "rooftop") ? rooftop() : ((id === "arena") ? arena() : club()))));
    }
    return get(made, id);
  };
  return Venues_2;
})();

export const Lobby = (() => {
  let Lobby_2 = [];
  Lobby_2.MOST = 16;
  let CUP = ["club", "rooftop", "arena"];
  let FORMATS = { "tiebreak": true, "short": true, "set": true, "fullSuper": true, "full": true };
  let DEUCES = { "star": true, "golden": true, "advantage": true };
  Lobby_2.new = function (out, seed) {
    return { "out": out, "people": [], "rooms": [], "count": 0, "seed": seed, "now": 0, "day": 0, "ticks": 0, "onNews": undefined, "friends": function () {
      return false;
    } };
  };
  function dice(l) {
    l.seed = mod((mul(l.seed, 48271)), 2147483647);
    return l.seed;
  }
  Lobby_2.cupLevel = function (p, round) {
    return Math.min(4, add(round, Math.min(1, p.cups)));
  };
  Lobby_2.enter = function (l_2, id, name_, profile) {
    Profile.today(profile, l_2.day);
    put(l_2.people, id, { "id": id, "name": name_, "p": profile, "room": undefined, "watch": undefined, "drill": undefined, "tokens": 60 });
    l_2.out(id, { "k": "profile", "p": profile });
    Lobby_2.courts(l_2);
  };
  function who(u) {
    let s = u.p.settings;
    return { "id": u.id, "name": u.name, "hand": ((s.hand === "leftHand") ? (-1) : 1), "assisted": (s.mode === "assisted"), "racket": u.p.racket, "side": (truthy(L.t = u.side) ? L.t : 1) };
  }
  function close(l_3, r) {
    put(l_3.rooms, r.id, undefined);
    for (let $t150 = l_3.people, $k150 = listy($t150) ? null : keysOf($t150), $n150 = ($k150 || $t150).length, $i150 = 0; $i150 < $n150; $i150++) { const _ = $k150 ? $k150[$i150] : $i150 + 1, u_2 = $k150 ? $t150[$k150[$i150]] : $t150[$i150];
      if (same(u_2.watch, r)) {
        u_2.watch = undefined;
        l_3.out(u_2.id, { "k": "gone" });
      }
    }
  }
  Lobby_2.out = function (l_4, u_3) {
    let r_2 = u_3.room;
    { const $r = [undefined, undefined, undefined]; u_3.watch = $r[0]; u_3.drill = $r[1]; u_3.room = $r[2]; }
    if (truthy(r_2)) {
      Room.leave(r_2, u_3.id);
      if ((Room.count(r_2) === 0)) {
        close(l_4, r_2);
      }
    }
  };
  Lobby_2.exit = function (l_5, id_2) {
    let u_4 = get(l_5.people, id_2);
    if (!truthy(u_4)) {
      return;
    }
    Lobby_2.out(l_5, u_4);
    put(l_5.people, id_2, undefined);
    Lobby_2.courts(l_5);
  };
  function sit(l_6, u_5, r_3) {
    if ((Room.join(r_3, who(u_5)) === undefined)) {
      return false;
    }
    { const $r = [r_3, false]; u_5.room = $r[0]; r_3.done = $r[1]; }
    l_6.out(u_5.id, { "k": "state", "state": Room.state(r_3) });
    return true;
  }
  function open(l_7, u_6, o) {
    let n = 0;
    for (let $t151 = l_7.rooms, $k151 = listy($t151) ? null : keysOf($t151), $n151 = ($k151 || $t151).length, $i151 = 0; $i151 < $n151; $i151++) { const __2 = $k151 ? $k151[$i151] : $i151 + 1;
      n = add(n, 1);
    }
    if ((n >= Lobby_2.MOST)) {
      l_7.out(u_6.id, { "k": "full" });
      return false;
    }
    l_7.count = add(l_7.count, 1);
    { const $r = [(str("c") + str(l_7.count)), dice(l_7), u_6.id]; o.id = $r[0]; o.seed = $r[1]; o.owner = $r[2]; }
    o.assisted = (u_6.p.settings.mode === "assisted");
    let r_4 = Room.new(o);
    put(l_7.rooms, r_4.id, r_4);
    return sit(l_7, u_6, r_4);
  }
  Lobby_2.courts = function (l_8) {
    for (let $t152 = l_8.people, $k152 = listy($t152) ? null : keysOf($t152), $n152 = ($k152 || $t152).length, $i152 = 0; $i152 < $n152; $i152++) { const __3 = $k152 ? $k152[$i152] : $i152 + 1, u_7 = $k152 ? $t152[$k152[$i152]] : $t152[$i152];
      if (!truthy(u_7.room)) {
        let list = [];
        for (let $t153 = l_8.rooms, $k153 = listy($t153) ? null : keysOf($t153), $n153 = ($k153 || $t153).length, $i153 = 0; $i153 < $n153; $i153++) { const __4 = $k153 ? $k153[$i153] : $i153 + 1, r_5 = $k153 ? $t153[$k153[$i153]] : $t153[$i153];
          let names = [];
          for (let $t154 = r_5.members, $k154 = listy($t154) ? null : keysOf($t154), $n154 = ($k154 || $t154).length, $i154 = 0; $i154 < $n154; $i154++) { const __5 = $k154 ? $k154[$i154] : $i154 + 1, x = $k154 ? $t154[$k154[$i154]] : $t154[$i154];
            names.push(x.name);
          }
          let room = (truthy(L.t = (((r_5.kind === "quick") || (((r_5.kind === "friends") && l_8.friends(u_7.id, r_5.owner)))))) ? (len(names) < 4) : L.t);
          list.push({ "id": r_5.id, "kind": r_5.kind, "venue": r_5.venue, "names": names, "join": room, "at": r_5.owner });
        }
        L.table_sort(list, function (a, b) {
          return (a.id < b.id);
        });
        l_8.out(u_7.id, { "k": "courts", "list": list });
      }
    }
  };
  let ask = { "quick": function (l_9, u_8, w) {
    u_8.side = ((w.seat === 2) ? 2 : 1);
    let best = undefined, most = 0;
    for (let $t155 = l_9.rooms, $k155 = listy($t155) ? null : keysOf($t155), $n155 = ($k155 || $t155).length, $i155 = 0; $i155 < $n155; $i155++) { const __6 = $k155 ? $k155[$i155] : $i155 + 1, r_6 = $k155 ? $t155[$k155[$i155]] : $t155[$i155];
      let n_2 = Room.count(r_6);
      if (((((r_6.kind === "quick") && (r_6.assisted === ((u_8.p.settings.mode === "assisted")))) && (n_2 < 4)) && (n_2 > most))) {
        { const $r = [r_6, n_2]; best = $r[0]; most = $r[1]; }
      }
    }
    if (truthy((truthy(L.t = best) ? sit(l_9, u_8, best) : L.t))) {
      return;
    }
    let level = L.math_clamp(add(1, fdiv(Profile.level(u_8.p.xp)[0], 5)), 1, 3);
    open(l_9, u_8, { "kind": "quick", "format": "tiebreak", "level": level, "venue": get(Venues.order, add(mod(dice(l_9), len(Venues.order)), 1)) });
  }, "friends": function (l_10, u_9, w_2) {
    u_9.side = ((w_2.seat === 2) ? 2 : 1);
    open(l_10, u_9, { "kind": "friends", "format": (truthy(get(FORMATS, w_2.format)) ? w_2.format : "short"), "deuce": (truthy(get(DEUCES, w_2.deuce)) ? w_2.deuce : "star"), "level": 2, "venue": Venues.get(w_2.venue).id });
  }, "solo": function (l_11, u_10, w_3) {
    u_10.side = ((w_3.seat === 2) ? 2 : 1);
    let level_2 = (((L.type(w_3.level) === "number") && same(w_3.level, w_3.level)) ? L.math_clamp(Math.floor(w_3.level), 1, 4) : 1);
    open(l_11, u_10, { "kind": "solo", "format": (truthy(get(FORMATS, w_3.format)) ? w_3.format : "tiebreak"), "deuce": (truthy(get(DEUCES, w_3.deuce)) ? w_3.deuce : "star"), "level": level_2, "venue": Venues.get(w_3.venue).id });
  }, "cup": function (l_12, u_11, w_4) {
    u_11.side = ((w_4.seat === 2) ? 2 : 1);
    let round_2 = add(u_11.p.cup, 1);
    open(l_12, u_11, { "kind": "cup", "format": "tiebreak", "level": Lobby_2.cupLevel(u_11.p, round_2), "venue": get(CUP, round_2), "round": round_2 });
  }, "enter": function (l_13, u_12, w_5) {
    let r_7 = get(l_13.rooms, w_5.id);
    if (truthy((truthy(L.t = (truthy(L.t = r_7) ? (((r_7.kind === "quick") || (((r_7.kind === "friends") && l_13.friends(u_12.id, r_7.owner))))) : L.t)) ? sit(l_13, u_12, r_7) : L.t))) {
      return;
    }
    l_13.out(u_12.id, { "k": "full" });
  }, "watch": function (l_14, u_13, w_6) {
    let r_8 = get(l_14.rooms, w_6.id);
    if (truthy(r_8)) {
      u_13.watch = r_8;
      l_14.out(u_13.id, { "k": "state", "state": Room.state(r_8), "watch": true });
    }
  } };
  function finite(x_2) {
    return (((L.type(x_2) === "number") && same(x_2, x_2)) && (Math.abs(x_2) < 1000000));
  }
  Lobby_2.wish = function (l_15, id_3, w_7) {
    let u_14 = get(l_15.people, id_3);
    if (((!truthy(u_14) || (L.type(w_7) !== "table")) || (L.type(w_7.k) !== "string"))) {
      return;
    }
    if ((u_14.tokens < 1)) {
      return;
    }
    u_14.tokens = sub(u_14.tokens, 1);
    let k = w_7.k;
    if (((((k === "press") || (k === "swing")) || (k === "choose")) || (k === "again"))) {
      if (truthy(u_14.room)) {
        Room.act(u_14.room, id_3, w_7);
      }
    } else if (truthy(get(ask, k))) {
      Lobby_2.out(l_15, u_14);
      get(ask, k)(l_15, u_14, w_7);
      Lobby_2.courts(l_15);
    } else if ((k === "leave")) {
      Lobby_2.out(l_15, u_14);
      Lobby_2.courts(l_15);
    } else if ((k === "pause")) {
      if (truthy(u_14.room)) {
        Room.pause(u_14.room, (w_7.on === true));
      }
    } else if ((k === "racket")) {
      u_14.p.racket = Racket.clean(w_7.build, ...Profile.level(u_14.p.xp));
      u_14.dirty = true;
    } else if ((k === "set")) {
      for (let $t156 = Profile.settings, $k156 = listy($t156) ? null : keysOf($t156), $n156 = ($k156 || $t156).length, $i156 = 0; $i156 < $n156; $i156++) { const __7 = $k156 ? $k156[$i156] : $i156 + 1, s_2 = $k156 ? $t156[$k156[$i156]] : $t156[$i156];
        if (same(s_2.id, w_7.id)) {
          for (let $t157 = s_2.options, $k157 = listy($t157) ? null : keysOf($t157), $n157 = ($k157 || $t157).length, $i157 = 0; $i157 < $n157; $i157++) { const __8 = $k157 ? $k157[$i157] : $i157 + 1, o_2 = $k157 ? $t157[$k157[$i157]] : $t157[$i157];
            if (same(o_2, w_7.value)) {
              put(u_14.p.settings, s_2.id, o_2);
              u_14.dirty = true;
            }
          }
        }
      }
      let s_3 = (truthy(L.t = u_14.room) ? Match.find(u_14.room.m, get(u_14.room.members, id_3).seat) : L.t);
      if (truthy((truthy(L.t = s_3) ? same(s_3.user, id_3) : L.t))) {
        let x_3 = who(u_14);
        { const $r = [x_3.hand, x_3.assisted]; s_3.hand = $r[0]; s_3.assisted = $r[1]; }
      }
    } else if ((k === "seen")) {
      if ((((w_7.id === "how") || (w_7.id === "keys")) || (w_7.id === "pad"))) {
        put(u_14.p.seen, w_7.id, true);
        u_14.dirty = true;
      }
    } else if ((k === "drill")) {
      for (let $t158 = Drills.list, $k158 = listy($t158) ? null : keysOf($t158), $n158 = ($k158 || $t158).length, $i158 = 0; $i158 < $n158; $i158++) { const __9 = $k158 ? $k158[$i158] : $i158 + 1, d = $k158 ? $t158[$k158[$i158]] : $t158[$i158];
        if (same(d.id, w_7.id)) {
          Lobby_2.out(l_15, u_14);
          u_14.drill = { "d": d, "at": l_15.now };
        }
      }
    } else if (truthy(((k === "drilled") && u_14.drill))) {
      let d_2 = u_14.drill.d, spent = sub(l_15.now, u_14.drill.at);
      u_14.drill = undefined;
      let e = w_7.e;
      if ((((L.type(e) !== "table") || !truthy(finite(e.score))) || !truthy(finite(e.rating)))) {
        return;
      }
      let shots = ((d_2.balls > 0) ? d_2.balls : Math.floor(e.score));
      if ((spent < mul(shots, 0.7))) {
        return;
      }
      let max = mul(d_2.balls, 3);
      let score = L.math_clamp(Math.floor(e.score), 0, ((max > 0) ? max : 400));
      let part = ((max > 0) ? div(score, max) : div(score, 30));
      let stars = ((max > 0) ? (((part >= 0.8) ? 3 : ((part >= 0.55) ? 2 : ((part >= 0.3) ? 1 : 0)))) : (((score >= 30) ? 3 : ((score >= 15) ? 2 : ((score >= 6) ? 1 : 0)))));
      Profile.today(u_14.p, l_15.day);
      let news = Profile.drill(u_14.p, { "id": d_2.id, "score": score, "max": max, "stars": stars, "skill": d_2.skill, "rating": Math.floor(add(mul(100, Math.min(1, part)), 0.5)) });
      u_14.dirty = true;
      if (truthy(l_15.onNews)) {
        (l_15.onNews)(id_3, news);
      }
      l_15.out(id_3, { "k": "profile", "p": u_14.p, "news": news, "drill": d_2.id });
    }
  };
  Lobby_2.move = function (l_16, id_4, x_4, z, n_3) {
    let u_15 = get(l_16.people, id_4);
    if (truthy((truthy(L.t = u_15) ? u_15.room : L.t))) {
      Room.move(u_15.room, id_4, x_4, z, n_3);
    }
  };
  function results(l_17, r_9) {
    for (let $t159 = r_9.members, $k159 = listy($t159) ? null : keysOf($t159), $n159 = ($k159 || $t159).length, $i159 = 0; $i159 < $n159; $i159++) { const id_5 = $k159 ? $k159[$i159] : $i159 + 1;
      let u_16 = get(l_17.people, id_5);
      let [s_4, o_3] = Room.result(r_9, id_5);
      if (truthy((truthy(L.t = u_16) ? s_4 : L.t))) {
        Profile.today(u_16.p, l_17.day);
        let final = (truthy(L.t = ((r_9.kind === "cup") && o_3.won)) ? (u_16.p.cup === 2) : L.t);
        o_3.cup = final;
        if ((r_9.kind === "cup")) {
          u_16.p.cup = (truthy(o_3.won) ? mod((add(u_16.p.cup, 1)), 3) : 0);
        }
        let news_2 = Profile.match(u_16.p, s_4, o_3);
        u_16.dirty = true;
        if (truthy(l_17.onNews)) {
          (l_17.onNews)(id_5, news_2);
        }
        l_17.out(id_5, { "k": "profile", "p": u_16.p, "news": news_2, "result": { "won": o_3.won, "cup": (r_9.kind === "cup"), "final": final, "longest": o_3.longest, "winners": s_4.winners, "errors": s_4.errors, "glass": s_4.glass, "best": s_4.best } });
      }
    }
  }
  Lobby_2.step = function (l_18, dt, now, near) {
    l_18.now = now;
    l_18.ticks = add(l_18.ticks, 1);
    for (let $t160 = l_18.people, $k160 = listy($t160) ? null : keysOf($t160), $n160 = ($k160 || $t160).length, $i160 = 0; $i160 < $n160; $i160++) { const __10 = $k160 ? $k160[$i160] : $i160 + 1, u_17 = $k160 ? $t160[$k160[$i160]] : $t160[$i160];
      u_17.tokens = Math.min(60, add(u_17.tokens, mul(dt, 30)));
    }
    for (let $t161 = l_18.rooms, $k161 = listy($t161) ? null : keysOf($t161), $n161 = ($k161 || $t161).length, $i161 = 0; $i161 < $n161; $i161++) { const __11 = $k161 ? $k161[$i161] : $i161 + 1, r_10 = $k161 ? $t161[$k161[$i161]] : $t161[$i161];
      let news_3 = Room.step(r_10, dt, now);
      let users = [];
      for (let $t162 = r_10.members, $k162 = listy($t162) ? null : keysOf($t162), $n162 = ($k162 || $t162).length, $i162 = 0; $i162 < $n162; $i162++) { const id_6 = $k162 ? $k162[$i162] : $i162 + 1;
        users.push(id_6);
      }
      for (let $t163 = l_18.people, $k163 = listy($t163) ? null : keysOf($t163), $n163 = ($k163 || $t163).length, $i163 = 0; $i163 < $n163; $i163++) { const id_7 = $k163 ? $k163[$i163] : $i163 + 1, u_18 = $k163 ? $t163[$k163[$i163]] : $t163[$i163];
        if (same(u_18.watch, r_10)) {
          users.push(id_7);
        }
      }
      if ((len(news_3) > 0)) {
        for (let $t164 = users, $k164 = listy($t164) ? null : keysOf($t164), $n164 = ($k164 || $t164).length, $i164 = 0; $i164 < $n164; $i164++) { const __12 = $k164 ? $k164[$i164] : $i164 + 1, id_8 = $k164 ? $t164[$k164[$i164]] : $t164[$i164];
          l_18.out(id_8, { "k": "news", "list": news_3 });
        }
      }
      if ((mod(l_18.ticks, 3) === 0)) {
        near(users, Room.near(r_10));
      }
      if ((r_10.m.stage === "over")) {
        if (!truthy(r_10.done)) {
          r_10.done = true;
          results(l_18, r_10);
        }
      } else {
        r_10.done = false;
      }
    }
  };
  return Lobby_2;
})();

export const Mirror = (() => {
  let STEP = BallSim.STEP;
  let Mirror_2 = [];
  function emit(m, e) {
    m.events.push(e);
  }
  function seat(d) {
    let s = Match.seat(d.id, { "human": d.human, "hand": d.hand, "assisted": d.assisted, "name": d.name, "feel": d.feel, "look": d.look, "level": d.level });
    { const $r = [d.user, V(d.x, 0, d.z)]; s.user = $r[0]; s.pos = $r[1]; }
    s.goal = s.pos;
    return s;
  }
  Mirror_2.new = function (state, me, now) {
    let seats = [];
    for (let $t165 = state.seats, $k165 = listy($t165) ? null : keysOf($t165), $n165 = ($k165 || $t165).length, $i165 = 0; $i165 < $n165; $i165++) { const i = $k165 ? $k165[$i165] : $i165 + 1, d_2 = $k165 ? $t165[$k165[$i165]] : $t165[$i165];
      put(seats, i, seat(d_2));
    }
    let m_2 = Match.new({ "seats": seats, "format": state.format, "deuce": state.deuce, "pace": state.pace, "strict": false });
    { const $r = [true, me, state, state.n]; m_2.mirror = $r[0]; m_2.user = $r[1]; m_2.info = $r[2]; m_2.n = $r[3]; }
    { const $r = [state.score, state.stage, state.attempt, state.launches]; m_2.score = $r[0]; m_2.stage = $r[1]; m_2.attempt = $r[2]; m_2.launches = $r[3]; }
    { const $r = [L.zero, (-1), 0, undefined]; m_2.slide = $r[0]; m_2.shown = $r[1]; m_2.started = $r[2]; m_2.before = $r[3]; }
    m_2.next = undefined;
    m_2.paused = (state.paused === true);
    m_2.guess = false;
    m_2.me = 0;
    for (let $t166 = seats, $k166 = listy($t166) ? null : keysOf($t166), $n166 = ($k166 || $t166).length, $i166 = 0; $i166 < $n166; $i166++) { const _ = $k166 ? $k166[$i166] : $i166 + 1, s_2 = $k166 ? $t166[$k166[$i166]] : $t166[$i166];
      if (same(s_2.user, me)) {
        m_2.me = s_2.id;
      }
    }
    if (truthy(state.launch)) {
      Mirror_2.fly(m_2, state.launch, state.launch.time, false);
      m_2.shown = m_2.launches;
      if (truthy(now)) {
        Mirror_2.skip(m_2, Math.floor(div(mul(L.math_clamp(sub(now, state.launch.time), 0, 6), m_2.pace), STEP)), undefined);
      }
    }
    return m_2;
  };
  function notes(m_3, by, name_, pos) {
    let s_3 = Match.find(m_3, by);
    if (((name_ === "drop") || !truthy(s_3))) {
      return undefined;
    }
    let side = Match.sideOf(m_3, s_3.pair);
    if (((name_ === "serveFlat") || (name_ === "serveSlice"))) {
      return Referee.serve(side, Score.fromRight(m_3.score), m_3.outside);
    }
    return Referee.rally(side, m_3.outside);
  }
  Mirror_2.fly = function (m_4, l, time, guess) {
    let was = Mirror_2.seen(m_4);
    m_4.ref = (truthy(L.t = (truthy(L.t = l.ref) ? Referee.copy(l.ref) : L.t)) ? L.t : notes(m_4, l.by, l.name, l.pos));
    m_4.launches = sub(l.id, 1);
    Match.fly(m_4, l.by, l.name, l.pos, l.vel, l.spin, 0);
    L.table_remove(m_4.events);
    { const $r = [0, time, guess, undefined, l.by]; m_4.acc = $r[0]; m_4.started = $r[1]; m_4.guess = $r[2]; m_4.next = $r[3]; m_4.hitter = $r[4]; }
    m_4.stage = ((l.name === "drop") ? "drop" : "live");
    m_4.slide = (truthy((truthy(L.t = was) ? (L.vector_magnitude(sub(was, l.pos)) < 1.5) : L.t)) ? sub(was, l.pos) : L.zero);
  };
  Mirror_2.skip = function (m_5, at, was_2) {
    let [b, f, r] = Match.replay(m_5.launch, Math.max(0, at));
    { const $r = [b, b.pos, f, Math.max(0, at), 0]; m_5.ball = $r[0]; m_5.last = $r[1]; m_5.flight = $r[2]; m_5.tick = $r[3]; m_5.acc = $r[4]; }
    if (truthy(r)) {
      m_5.ref = r;
    }
    let gap = (truthy(was_2) ? sub(was_2, b.pos) : L.zero);
    m_5.slide = ((L.vector_magnitude(gap) < 6) ? gap : L.zero);
  };
  function announce(m_6, l_2, hit) {
    if ((m_6.shown >= l_2.id)) {
      return;
    }
    m_6.shown = l_2.id;
    emit(m_6, { "kind": "launch", "id": l_2.id, "by": l_2.by, "name": l_2.name, "pos": l_2.pos, "vel": l_2.vel, "spin": l_2.spin });
    if (truthy(hit)) {
      emit(m_6, hit);
    }
  }
  function hitOf(by_2, shot) {
    return { "kind": "hit", "by": by_2, "name": shot.name, "pos": shot.pos, "speed": L.vector_magnitude(shot.vel), "timing": shot.timing, "stretch": shot.stretch, "side": shot.side };
  }
  Mirror_2.press = function (m_7, now_2) {
    let s_4 = Match.find(m_7, m_7.me);
    if ((!truthy(s_4) || !truthy(Match.press(m_7, m_7.me)))) {
      return undefined;
    }
    L.table_remove(m_7.events);
    { const $r = [now_2, true, 0, undefined]; m_7.started = $r[0]; m_7.guess = $r[1]; m_7.acc = $r[2]; m_7.before = $r[3]; }
    announce(m_7, m_7.launch);
    return { "k": "press" };
  };
  Mirror_2.swing = function (m_8, order) {
    let s_5 = Match.find(m_8, m_8.me);
    if ((!truthy(s_5) || !truthy(m_8.launch))) {
      return undefined;
    }
    let tick = m_8.tick, before = len(m_8.events);
    let h = Match.swing(m_8, m_8.me, order);
    if ((!truthy(h) && (len(m_8.events) === before))) {
      return undefined;
    }
    if (truthy(h)) {
      m_8.next = { "tick": h.tick, "launch": m_8.launch.id, "shot": h.shot, "by": m_8.me, "mine": true };
    }
    return { "k": "swing", "order": order, "launch": m_8.launch.id, "tick": tick, "x": s_5.pos.x, "z": s_5.pos.z, "place": m_8.n };
  };
  function clear(m_9) {
    { const $r = [undefined, undefined, undefined, false, L.zero]; m_9.ball = $r[0]; m_9.launch = $r[1]; m_9.next = $r[2]; m_9.guess = $r[3]; m_9.slide = $r[4]; }
    for (let $t167 = m_9.seats, $k167 = listy($t167) ? null : keysOf($t167), $n167 = ($k167 || $t167).length, $i167 = 0; $i167 < $n167; $i167++) { const __2 = $k167 ? $k167[$i167] : $i167 + 1, s_6 = $k167 ? $t167[$k167[$i167]] : $t167[$i167];
      s_6.hit = undefined;
    }
  }
  let take = { "launch": function (m_10, e_2, __3) {
    if (truthy((truthy(L.t = (truthy(L.t = (truthy(L.t = (truthy(L.t = m_10.launch) ? same(m_10.launch.id, e_2.id) : L.t)) ? m_10.guess : L.t)) ? same(m_10.launch.by, e_2.by) : L.t)) ? same(m_10.launch.name, e_2.name) : L.t))) {
      { const $r = [false, e_2.time]; m_10.guess = $r[0]; m_10.started = $r[1]; }
      m_10.before = undefined;
      if ((add(L.vector_magnitude(sub(m_10.launch.pos, e_2.pos)), L.vector_magnitude(sub(m_10.launch.vel, e_2.vel))) > 0.0001)) {
        let was_3 = Mirror_2.seen(m_10), at_2 = m_10.tick;
        let ref = m_10.launch.ref;
        Mirror_2.fly(m_10, { "id": e_2.id, "by": e_2.by, "name": e_2.name, "pos": e_2.pos, "vel": e_2.vel, "spin": e_2.spin, "ref": ref }, e_2.time, false);
        Mirror_2.skip(m_10, at_2, was_3);
        m_10.fixed = add(((truthy(L.t = m_10.fixed) ? L.t : 0)), 1);
      }
    } else if ((!truthy(m_10.launch) || (e_2.id >= m_10.launch.id))) {
      Mirror_2.fly(m_10, e_2, e_2.time, false);
      announce(m_10, m_10.launch, undefined);
    }
  }, "hit": function (m_11, e_3, __4) {
    if (truthy((truthy(L.t = e_3.launch) ? !same(m_11.hits, e_3.launch) : L.t))) {
      m_11.hits = e_3.launch;
      emit(m_11, e_3);
    }
  }, "swing": function (m_12, e_4, __5) {
    if (same(e_4.by, m_12.me)) {
      return;
    }
    let s_7 = Match.find(m_12, e_4.by);
    if (truthy(s_7)) {
      s_7.hit = { "tick": e_4.tick };
    }
    if (truthy((truthy(L.t = (truthy(L.t = e_4.shot) ? m_12.launch : L.t)) ? same(m_12.launch.id, e_4.launch) : L.t))) {
      m_12.next = { "tick": e_4.tick, "launch": e_4.launch, "shot": e_4.shot, "by": e_4.by };
    }
    emit(m_12, e_4);
  }, "whiff": function (m_13, e_5, __6) {
    if (!same(e_5.by, m_13.me)) {
      emit(m_13, e_5);
    }
  }, "deny": function (m_14, e_6, now_3) {
    if (!same(e_6.to, m_14.user)) {
      return;
    }
    let s_8 = Match.find(m_14, m_14.me);
    if (truthy(s_8)) {
      s_8.hit = undefined;
    }
    if (truthy((truthy(L.t = m_14.next) ? m_14.next.mine : L.t))) {
      m_14.next = undefined;
    }
    if (truthy((truthy(L.t = m_14.guess) ? m_14.before : L.t))) {
      let b_2 = m_14.before;
      { const $r = [undefined, b_2.launch.id, b_2.launch.id]; m_14.before = $r[0]; m_14.shown = $r[1]; m_14.hits = $r[2]; }
      let was_4 = Mirror_2.seen(m_14);
      Mirror_2.fly(m_14, b_2.launch, b_2.time, false);
      Mirror_2.skip(m_14, Math.floor(div(mul(Math.min(6, sub(now_3, b_2.time)), m_14.pace), STEP)), was_4);
    } else if (truthy((truthy(L.t = (truthy(L.t = m_14.guess) ? m_14.launch : L.t)) ? (m_14.launch.name === "drop") : L.t))) {
      clear(m_14);
      m_14.stage = "ready";
      m_14.launches = e_6.launches;
      m_14.shown = e_6.launches;
    }
  }, "place": function (m_15, e_7, __7) {
    clear(m_15);
    { const $r = [e_7.launches, e_7.launches, e_7.launches]; m_15.launches = $r[0]; m_15.shown = $r[1]; m_15.hits = $r[2]; }
    { const $r = [undefined, "ready", e_7.score, e_7.attempt, e_7.n]; m_15.ref = $r[0]; m_15.stage = $r[1]; m_15.score = $r[2]; m_15.attempt = $r[3]; m_15.n = $r[4]; }
    for (let $t168 = e_7.at, $k168 = listy($t168) ? null : keysOf($t168), $n168 = ($k168 || $t168).length, $i168 = 0; $i168 < $n168; $i168++) { const i_2 = $k168 ? $k168[$i168] : $i168 + 1, at_3 = $k168 ? $t168[$k168[$i168]] : $t168[$i168];
      let s_9 = get(m_15.seats, i_2);
      s_9.pos = V(at_3[0], 0, at_3[1]);
      { const $r = [s_9.pos, 0]; s_9.goal = $r[0]; s_9.busy = $r[1]; }
    }
    emit(m_15, e_7);
  }, "seat": function (m_16, e_8, __8) {
    for (let $t169 = m_16.seats, $k169 = listy($t169) ? null : keysOf($t169), $n169 = ($k169 || $t169).length, $i169 = 0; $i169 < $n169; $i169++) { const i_3 = $k169 ? $k169[$i169] : $i169 + 1, s_10 = $k169 ? $t169[$k169[$i169]] : $t169[$i169];
      if (same(s_10.id, e_8.seat.id)) {
        put(m_16.seats, i_3, seat(e_8.seat));
      }
    }
    m_16.me = 0;
    for (let $t170 = m_16.seats, $k170 = listy($t170) ? null : keysOf($t170), $n170 = ($k170 || $t170).length, $i170 = 0; $i170 < $n170; $i170++) { const __9 = $k170 ? $k170[$i170] : $i170 + 1, s_11 = $k170 ? $t170[$k170[$i170]] : $t170[$i170];
      if (same(s_11.user, m_16.user)) {
        m_16.me = s_11.id;
      }
    }
    emit(m_16, e_8);
  }, "again": function (m_17, e_9, __10) {
    clear(m_17);
    { const $r = ["ready", e_9.launches, e_9.launches, e_9.launches]; m_17.stage = $r[0]; m_17.launches = $r[1]; m_17.shown = $r[2]; m_17.hits = $r[3]; }
    emit(m_17, e_9);
  }, "point": function (m_18, e_10, __11) {
    m_18.wait = (truthy(e_10.replay) ? add(add(Cinema.HOLD, Cinema.REPLAY), 0.4) : 2.3);
    { const $r = ["dead", e_10.score, add(m_18.points, 1)]; m_18.stage = $r[0]; m_18.score = $r[1]; m_18.points = $r[2]; }
    m_18.longest = Math.max(m_18.longest, e_10.shots);
    emit(m_18, e_10);
  }, "fault": function (m_19, e_11, __12) {
    m_19.stage = "dead";
    emit(m_19, e_11);
  }, "let": function (m_20, e_12, __13) {
    m_20.stage = "dead";
    emit(m_20, e_12);
  }, "choose": function (m_21, e_13, __14) {
    clear(m_21);
    { const $r = ["choose", e_13.score]; m_21.stage = $r[0]; m_21.score = $r[1]; }
    emit(m_21, e_13);
  }, "pause": function (m_22, e_14, __15) {
    m_22.paused = true;
    emit(m_22, e_14);
  }, "resume": function (m_23, e_15, __16) {
    m_23.paused = false;
    m_23.started = add(m_23.started, e_15.gap);
    if (truthy(m_23.before)) {
      m_23.before.time = add(m_23.before.time, e_15.gap);
    }
    emit(m_23, e_15);
  }, "match": function (m_24, e_16, __17) {
    { const $r = ["over", e_16.score]; m_24.stage = $r[0]; m_24.score = $r[1]; }
    emit(m_24, e_16);
  }, "ends": function (m_25, e_17, __18) {
    emit(m_25, e_17);
  } };
  Mirror_2.receive = function (m_26, news, now_4) {
    for (let $t171 = news, $k171 = listy($t171) ? null : keysOf($t171), $n171 = ($k171 || $t171).length, $i171 = 0; $i171 < $n171; $i171++) { const __19 = $k171 ? $k171[$i171] : $i171 + 1, e_18 = $k171 ? $t171[$k171[$i171]] : $t171[$i171];
      let f_2 = get(take, e_18.kind);
      if (truthy(f_2)) {
        f_2(m_26, e_18, now_4);
      } else {
        emit(m_26, e_18);
      }
    }
  };
  Mirror_2.near = function (m_27, list) {
    if (!same(list[0], m_27.n)) {
      return;
    }
    for (let $t172 = m_27.seats, $k172 = listy($t172) ? null : keysOf($t172), $n172 = ($k172 || $t172).length, $i172 = 0; $i172 < $n172; $i172++) { const i_4 = $k172 ? $k172[$i172] : $i172 + 1, s_12 = $k172 ? $t172[$k172[$i172]] : $t172[$i172];
      s_12.brain.plan = ((same(list[9], s_12.id) || same(list[10], s_12.id)) ? { "far": true } : undefined);
      if (truthy((same(s_12.id, m_27.me) && get(list, add(mul(i_4, 2), 1))))) {
        let gap_2 = sub(V(get(list, mul(i_4, 2)), 0, get(list, add(mul(i_4, 2), 1))), s_12.pos);
        if ((L.vector_magnitude(gap_2) > 1.6)) {
          s_12.pos = add(s_12.pos, mul(gap_2, 0.25));
        }
      }
      if (truthy((!same(s_12.id, m_27.me) && get(list, add(mul(i_4, 2), 1))))) {
        s_12.goal = V(get(list, mul(i_4, 2)), 0, get(list, add(mul(i_4, 2), 1)));
      }
    }
  };
  Mirror_2.step = function (m_28, dt, now_5) {
    if (truthy(m_28.paused)) {
      return;
    }
    for (let $t173 = m_28.seats, $k173 = listy($t173) ? null : keysOf($t173), $n173 = ($k173 || $t173).length, $i173 = 0; $i173 < $n173; $i173++) { const __20 = $k173 ? $k173[$i173] : $i173 + 1, s_13 = $k173 ? $t173[$k173[$i173]] : $t173[$i173];
      if ((s_13.busy > 0)) {
        s_13.busy = sub(s_13.busy, dt);
      }
      if (truthy((!same(s_13.id, m_28.me) && s_13.goal))) {
        let gap_3 = sub(s_13.goal, s_13.pos);
        if ((L.vector_magnitude(gap_3) > 3)) {
          s_13.pos = s_13.goal;
        } else {
          s_13.pos = add(s_13.pos, mul(gap_3, (sub(1, L.math_exp(mul(neg(dt), 14))))));
        }
      }
    }
    if ((m_28.wait > 0)) {
      m_28.wait = sub(m_28.wait, dt);
    }
    m_28.slide = mul(m_28.slide, L.math_exp(mul(neg(dt), 9)));
    if (!truthy(m_28.ball)) {
      return;
    }
    let usual = div(mul(dt, m_28.pace), STEP);
    let late = sub(sub(div(mul((sub(now_5, m_28.started)), m_28.pace), STEP), (add(m_28.tick, div(m_28.acc, STEP)))), usual);
    let go = add(usual, L.math_clamp(mul(late, Math.min(1, mul(dt, 10))), mul(neg(usual), 0.4), mul(usual, 0.5)));
    if ((Math.abs(late) > 170)) {
      go = Math.max(0, add(usual, late));
    }
    m_28.acc = add(m_28.acc, mul(go, STEP));
    let n = 0;
    while (truthy(((m_28.acc >= STEP) && m_28.ball))) {
      m_28.acc = sub(m_28.acc, STEP);
      n = add(n, 1);
      if ((n > 1500)) {
        m_28.acc = 0;
        break;
      }
      let hits = [];
      m_28.last = m_28.ball.pos;
      BallSim.step(m_28.ball, STEP, hits);
      m_28.tick = add(m_28.tick, 1);
      m_28.flight.since = add(m_28.flight.since, STEP);
      for (let $t174 = hits, $k174 = listy($t174) ? null : keysOf($t174), $n174 = ($k174 || $t174).length, $i174 = 0; $i174 < $n174; $i174++) { const __21 = $k174 ? $k174[$i174] : $i174 + 1, c = $k174 ? $t174[$k174[$i174]] : $t174[$i174];
        Swing.note(m_28.flight, c);
        if (truthy(m_28.ref)) {
          Referee.ball(m_28.ref, c);
        }
        emit(m_28, { "kind": "touch", "surface": c.surface, "name": c.name, "pos": c.pos, "normal": c.normal, "speed": c.speed });
      }
      let x = m_28.next;
      if (truthy((truthy(L.t = (truthy(L.t = x) ? same(x.launch, m_28.launch.id) : L.t)) ? (m_28.tick >= x.tick) : L.t))) {
        m_28.next = undefined;
        if (truthy((truthy(L.t = x.shot) ? (((m_28.stage === "live") || (m_28.stage === "drop"))) : L.t))) {
          m_28.before = { "launch": m_28.launch, "time": m_28.started };
          let id = add(m_28.launch.id, 1);
          let early = div(mul(m_28.tick, STEP), m_28.pace);
          Mirror_2.fly(m_28, { "id": id, "by": x.by, "name": x.shot.name, "pos": x.shot.pos, "vel": x.shot.vel, "spin": x.shot.spin }, add(m_28.started, early), true);
          m_28.hits = id;
          announce(m_28, m_28.launch, hitOf(x.by, x.shot));
        }
      }
    }
  };
  Mirror_2.seen = function (m_29) {
    if (!truthy(m_29.ball)) {
      return undefined;
    }
    return add(add(m_29.last, mul((sub(m_29.ball.pos, m_29.last)), Math.min(1, div(m_29.acc, STEP)))), m_29.slide);
  };
  return Mirror_2;
})();

export const Moves = (() => {
  let Moves_2 = [];
  let v = V;
  function move(back, backTip, meetTip, open, thru, thruTip, follow, twist, unwind, lean, crouch, jump, off) {
    return { "back": back, "backTip": backTip, "meetTip": meetTip, "open": open, "thru": thru, "thruTip": thruTip, "follow": follow, "twist": twist, "unwind": unwind, "lean": lean, "crouch": crouch, "jump": jump, "off": off };
  }
  Moves_2.list = { "serveFlat": move(v(0.55, (-0.5), 0.2), v(0.7, 0.5, 0.5), v(1, (-0.25), (-0.1)), 0.02, v((-0.15), 0, (-0.75)), v((-0.5), 0.8, (-0.3)), 0.32, 0.7, (-0.35), 0.15, 0.35, 0, "balance"), "serveSlice": move(v(0.5, (-0.25), 0.25), v(0.5, 0.85, 0.3), v(1, (-0.1), (-0.1)), 0.3, v((-0.2), (-0.55), (-0.65)), v((-0.5), 0.35, (-0.7)), 0.34, 0.8, (-0.3), 0.2, 0.4, 0, "balance"), "forehand": move(v(0.65, (-0.5), 0.18), v(0.75, 0.35, 0.55), v(1, 0.05, (-0.15)), (-0.08), v((-0.4), 0.05, (-0.5)), v((-0.6), 0.75, 0.1), 0.3, 0.75, (-0.45), 0.12, 0.3, 0, "point"), "backhand": move(v(0.6, (-0.45), 0.15), v(0.75, 0.5, 0.45), v(1, 0.05, (-0.15)), 0, v((-0.45), 0, (-0.45)), v((-0.7), 0.65, 0), 0.3, 0.85, (-0.35), 0.12, 0.3, 0, "throat"), "slice": move(v(0.5, (-0.1), 0.1), v(0.35, 0.95, 0.25), v(0.95, 0.15, (-0.1)), 0.35, v((-0.2), (-0.45), (-0.75)), v((-0.35), 0.6, (-0.7)), 0.34, 0.65, (-0.2), 0.15, 0.25, 0, "throat"), ["return"]: move(v(0.5, (-0.45), 0.05), v(0.7, 0.55, 0.35), v(1, 0.1, (-0.15)), 0.05, v((-0.25), (-0.05), (-0.7)), v((-0.5), 0.8, (-0.3)), 0.26, 0.5, (-0.3), 0.15, 0.35, 0, "throat"), "volley": move(v(0.48, (-0.12), (-0.25)), v(0.35, 0.9, 0.15), v(0.75, 0.55, (-0.15)), 0.2, v(0.05, (-0.35), (-0.85)), v(0.1, 0.75, (-0.6)), 0.24, 0.35, (-0.1), 0.18, 0.2, 0, "throat"), "block": move(v(0.38, (-0.22), (-0.4)), v(0.3, 0.92, 0), v(0.7, 0.65, (-0.1)), 0.12, v(0.25, (-0.28), (-0.7)), v(0.4, 0.85, (-0.2)), 0.18, 0.15, 0, 0.1, 0.25, 0, "throat"), "half": move(v(0.5, (-0.8), (-0.05)), v(0.85, (-0.2), 0.3), v(0.95, (-0.35), (-0.1)), (-0.05), v(0, (-0.45), (-0.75)), v(0.2, 0.5, (-0.8)), 0.25, 0.4, (-0.15), 0.3, 0.75, 0, "balance"), "lob": move(v(0.5, (-0.75), 0.1), v(0.8, (-0.1), 0.5), v(0.95, (-0.15), (-0.2)), 0.75, v((-0.1), 0.3, (-0.55)), v((-0.25), 0.95, 0), 0.42, 0.5, (-0.25), 0.05, 0.55, 0, "balance"), "chiquita": move(v(0.5, (-0.55), 0), v(0.8, 0.2, 0.35), v(1, (-0.05), (-0.15)), 0, v((-0.05), (-0.2), (-0.75)), v((-0.1), 0.75, (-0.6)), 0.32, 0.45, (-0.2), 0.2, 0.5, 0, "balance"), "drop": move(v(0.42, (-0.1), (-0.3)), v(0.3, 0.95, 0.1), v(0.8, 0.5, (-0.1)), 0.55, v(0.3, (-0.35), (-0.6)), v(0.55, 0.4, (-0.7)), 0.24, 0.3, 0.1, 0.15, 0.3, 0, "balance"), "counterDrop": move(v(0.45, (-0.75), (-0.2)), v(0.85, (-0.1), (-0.2)), v(0.9, (-0.3), (-0.3)), 0.6, v(0.2, (-0.4), (-0.75)), v(0.4, 0.5, (-0.75)), 0.26, 0.25, 0, 0.35, 0.7, 0, "balance"), "backExit": move(v(0.62, (-0.6), 0.2), v(0.8, 0.1, 0.55), v(1, (-0.05), (-0.15)), 0, v((-0.4), 0.05, (-0.55)), v((-0.6), 0.75, 0), 0.32, 0.95, (-0.4), 0.15, 0.5, 0, "point"), "sideExit": move(v(0.55, (-0.55), 0.15), v(0.8, 0.25, 0.45), v(1, 0, (-0.15)), 0.05, v((-0.3), 0, (-0.6)), v((-0.55), 0.8, (-0.1)), 0.3, 0.8, (-0.35), 0.15, 0.45, 0, "balance"), "doubleExit": move(v(0.55, (-0.65), 0.2), v(0.85, 0, 0.5), v(1, (-0.1), (-0.15)), 0.1, v((-0.25), (-0.05), (-0.65)), v((-0.5), 0.8, (-0.2)), 0.32, 1.05, (-0.3), 0.18, 0.55, 0, "balance"), "bajada": move(v(0.5, 0.2, 0.2), v(0.4, 0.9, 0.4), v(0.85, 0.5, (-0.1)), (-0.12), v((-0.4), (-0.5), (-0.5)), v((-0.6), 0.1, (-0.7)), 0.3, 1, (-0.5), 0.2, 0.15, 0.05, "point"), "contrapared": move(v(0.45, (-0.7), (-0.4)), v(0.8, (-0.2), (-0.5)), v(0.95, (-0.2), 0.2), 0.5, v(0.1, 0.15, 0.6), v(0, 0.9, 0.45), 0.34, 1.9, 2.3, 0.1, 0.55, 0, "balance"), "bandeja": move(v(0.4, 0.12, 0.2), v(0.25, 0.95, 0.35), v(0.5, 0.85, (-0.05)), 0.22, v(0.1, (-0.35), (-0.75)), v((-0.15), 0.35, (-0.95)), 0.36, 0.95, (-0.15), 0.08, 0.1, 0, "point"), "vibora": move(v(0.45, 0.05, 0.25), v(0.45, 0.85, 0.45), v(0.85, 0.55, (-0.05)), 0.08, v((-0.45), (-0.35), (-0.5)), v((-0.8), 0.05, (-0.6)), 0.26, 1.1, (-0.45), 0.12, 0.15, 0.05, "point"), "rulo": move(v(0.2, 0.1, 0.3), v(0.1, 0.9, 0.5), v(0.1, 0.98, 0), 0, v(0.55, (-0.15), (-0.6)), v(0.8, 0.3, (-0.5)), 0.3, 0.9, 0.1, 0.1, 0.1, 0.05, "point"), "smash": move(v(0.3, 0.05, 0.4), v(0.15, (-0.6), 0.8), v(0.15, 0.98, (-0.05)), (-0.16), v((-0.3), (-0.65), (-0.5)), v((-0.3), (-0.7), (-0.6)), 0.24, 1, (-0.5), 0.25, 0.1, 0.22, "point"), "kick": move(v(0.22, 0, 0.42), v(0.1, (-0.7), 0.7), v(0.05, 1, 0.05), (-0.1), v(0.1, (-0.7), (-0.5)), v(0.3, (-0.8), (-0.4)), 0.22, 1.05, (-0.45), 0.3, 0.1, 0.3, "point"), "x3": move(v(0.22, 0, 0.42), v(0.1, (-0.7), 0.7), v(0.2, 0.98, 0.05), (-0.1), v(0.3, (-0.65), (-0.55)), v(0.5, (-0.7), (-0.4)), 0.22, 1.15, (-0.55), 0.3, 0.1, 0.34, "point"), "x4": move(v(0.28, 0.05, 0.45), v(0.1, (-0.75), 0.65), v(0.05, 1, 0), (-0.2), v((-0.25), (-0.75), (-0.5)), v((-0.3), (-0.8), (-0.5)), 0.2, 1.05, (-0.6), 0.35, 0.1, 0.4, "point"), "recovery": move(v(0.6, (-0.8), 0), v(0.9, (-0.1), 0.4), v(1, (-0.1), (-0.2)), 0.6, v((-0.05), 0.2, (-0.65)), v((-0.1), 0.95, (-0.2)), 0.4, 0.4, (-0.2), 0.25, 0.45, 0, "balance") };
  let READY_AT = v(0.16, (-0.36), (-0.55)), READY_TIP = v((-0.45), 0.8, (-0.3)), READY_LOOK = v((-0.35), 0, (-1));
  function mix(a, b, t) {
    return add(a, mul((sub(b, a)), t));
  }
  function n(a_2) {
    return L.vector_normalize(a_2);
  }
  Moves_2.ready = function (breath) {
    return { "at": add(READY_AT, v(0, mul(0.008, Math.sin(mul(breath, 2.2))), 0)), "tip": n(READY_TIP), "look": n(READY_LOOK), "twist": 0, "lean": 0.12, "crouch": 0.18, "jump": 0, "off": "throat", "reach": 0 };
  };
  Moves_2.mood = function (name_, clock) {
    if ((name_ === "joy")) {
      let hop = Math.abs(Math.sin(mul(clock, 6.2)));
      return { "at": v(0.3, add(0.2, mul(0.07, Math.sin(mul(clock, 12.4)))), (-0.14)), "tip": n(v(0.12, 1, (-0.1))), "look": n(v((-0.25), 0, (-1))), "twist": mul(0.22, Math.sin(mul(clock, 3.1))), "lean": (-0.08), "crouch": sub(0.3, mul(0.25, hop)), "jump": mul(0.3, hop), "off": "up", "reach": 0 };
    }
    return { "at": v(0.29, (-0.8), add((-0.1), mul(0.02, Math.sin(mul(clock, 1.6))))), "tip": n(v(0.12, (-0.8), (-0.6))), "look": n(v((-1), 0, (-0.15))), "twist": mul(0.06, Math.sin(mul(clock, 1.1))), "lean": 0.34, "crouch": 0.14, "jump": 0, "off": "hang", "reach": 0 };
  };
  Moves_2.prepare = function (name__2, side, amount, breath_2) {
    let r = Moves_2.ready(breath_2), s = get(Moves_2.list, name__2);
    let t_2 = mul(mul(amount, amount), (sub(3, mul(2, amount))));
    return { "at": mix(r.at, v(mul(s.back.x, side), s.back.y, s.back.z), t_2), "tip": n(mix(r.tip, v(mul(s.backTip.x, side), s.backTip.y, s.backTip.z), t_2)), "look": n(mix(r.look, v(side, 0.05, (-0.5)), t_2)), "twist": mul(mul(s.twist, side), t_2), "lean": add(r.lean, mul((sub(mul(s.lean, 0.5), r.lean)), t_2)), "crouch": add(r.crouch, mul((sub(s.crouch, r.crouch)), t_2)), "jump": 0, "off": ((t_2 > 0.5) ? s.off : "throat"), "reach": 0 };
  };
  Moves_2.swing = function (name__3, side_2, u, ball) {
    let s_2 = get(Moves_2.list, name__3);
    let back_2 = v(mul(s_2.back.x, side_2), s_2.back.y, s_2.back.z), backTip_2 = v(mul(s_2.backTip.x, side_2), s_2.backTip.y, s_2.backTip.z), thru_2 = v(mul(s_2.thru.x, side_2), s_2.thru.y, s_2.thru.z), thruTip_2 = v(mul(s_2.thruTip.x, side_2), s_2.thruTip.y, s_2.thruTip.z);
    let meetTip_2 = v(mul(s_2.meetTip.x, side_2), s_2.meetTip.y, s_2.meetTip.z);
    let turned = (name__3 === "contrapared");
    let face = v(mul((-0.1), side_2), s_2.open, (truthy(turned) ? 1 : (-1)));
    if ((u < 1)) {
      let t_3 = mul(u, u);
      return { "at": mix(back_2, ball, t_3), "tip": n(mix(backTip_2, meetTip_2, t_3)), "look": n(mix(v(side_2, 0.05, (truthy(turned) ? 0.3 : (-0.5))), face, t_3)), "twist": add(mul(mul(s_2.twist, side_2), (sub(1, t_3))), mul(mul(mul(s_2.unwind, 0.3), side_2), t_3)), "lean": mul(s_2.lean, t_3), "crouch": s_2.crouch, "jump": mul(s_2.jump, Math.sin(div(mul(Math.min(1, u), Math.PI), 2))), "off": s_2.off, "reach": t_3 };
    } else if ((u < 2)) {
      let t_4 = sub(1, mul((sub(2, u)), (sub(2, u))));
      return { "at": mix(ball, thru_2, t_4), "tip": n(mix(meetTip_2, thruTip_2, t_4)), "look": n(mix(face, v(neg(side_2), sub(face.y, 0.1), mul(face.z, 0.5)), t_4)), "twist": mul(mul(s_2.unwind, side_2), (add(0.3, mul(0.7, t_4)))), "lean": s_2.lean, "crouch": mul(s_2.crouch, (sub(1, mul(0.4, t_4)))), "jump": mul(s_2.jump, (sub(1, t_4))), "off": s_2.off, "reach": sub(1, t_4) };
    }
    let t_5 = Math.min(1, sub(u, 2));
    let r_2 = Moves_2.ready(0);
    t_5 = mul(mul(t_5, t_5), (sub(3, mul(2, t_5))));
    return { "at": mix(thru_2, r_2.at, t_5), "tip": n(mix(thruTip_2, r_2.tip, t_5)), "look": n(mix(v(neg(side_2), sub(face.y, 0.1), (-0.5)), r_2.look, t_5)), "twist": mul(mul(s_2.unwind, side_2), (sub(1, t_5))), "lean": add(s_2.lean, mul((sub(r_2.lean, s_2.lean)), t_5)), "crouch": add(mul(s_2.crouch, 0.6), mul((sub(r_2.crouch, mul(s_2.crouch, 0.6))), t_5)), "jump": 0, "off": "throat", "reach": 0 };
  };
  Moves_2.legs = function (phase, pace, crouch_2) {
    let a_3 = Math.sin(phase), b_2 = Math.sin(add(phase, Math.PI));
    let bend = mul(crouch_2, 0.9);
    let hipA = add(mul(mul(a_3, 0.75), pace), mul(bend, 0.55)), hipB = add(mul(mul(b_2, 0.75), pace), mul(bend, 0.55));
    let kneeA = add(mul(mul(Math.max(0, Math.cos(phase)), 1.15), pace), bend), kneeB = add(mul(mul(Math.max(0, Math.cos(add(phase, Math.PI))), 1.15), pace), bend);
    return [hipA, kneeA, hipB, kneeB, mul(mul(Math.abs(Math.cos(phase)), 0.035), pace)];
  };
  return Moves_2;
})();

export const Vault = (() => {
  let Vault_2 = [];
  Vault_2.LOCK = 600;
  Vault_2.EVERY = 150;
  Vault_2.load = function (store, key, job, now, wait) {
    for (let try_ = 1, $e175 = 6; try_ <= $e175; try_ += 1) {
      let mine = false, found = undefined;
      let ok = undefined(function () {
        store.update(key, function (old) {
          let d = ((L.type(old) === "table") ? old : []);
          let lock = d.lock;
          mine = ((((lock === undefined) || same(lock.job, job)) || (sub(now(), ((truthy(L.t = L.tonumber(lock.at)) ? L.t : 0))) > Vault_2.LOCK)) || (try_ >= 5));
          found = d.profile;
          if (!truthy(mine)) {
            return undefined;
          }
          return { "profile": d.profile, "lock": { "job": job, "at": now() } };
        });
      });
      if (truthy((truthy(L.t = ok) ? mine : L.t))) {
        return [Profile.clean(found), true];
      }
      wait((truthy(ok) ? 5 : add(1, try_)));
    }
    return [Profile.new(), false];
  };
  Vault_2.save = function (store_2, key_2, job_2, profile, now_2, last, wait_2) {
    for (let try__2 = 1, $e176 = 3; try__2 <= $e176; try__2 += 1) {
      let mine_2 = false;
      let ok_2 = undefined(function () {
        store_2.update(key_2, function (old_2) {
          let d_2 = ((L.type(old_2) === "table") ? old_2 : []);
          mine_2 = ((d_2.lock === undefined) || same(d_2.lock.job, job_2));
          if (!truthy(mine_2)) {
            return undefined;
          }
          return { "profile": profile, "lock": (truthy(last) ? undefined : { "job": job_2, "at": now_2() }) };
        });
      });
      if (truthy(ok_2)) {
        return mine_2;
      }
      wait_2(try__2);
    }
    return false;
  };
  return Vault_2;
})();

export const Words = (() => {
  let W = { "title": ["Four Walls Padel", "Quatro Paredes Padel", "Cuatro Paredes Pádel"], "tagline": ["Read the glass. Hold the net.", "Lê o vidro. Segura a rede.", "Lee el cristal. Gana la red."], "play": ["Play", "Jogar", "Jugar"], "quick": ["Quick match", "Jogo rápido", "Partido rápido"], "quickNote": ["One tie-break with bots, about 5 minutes", "Um tie-break com bots, cerca de 5 minutos", "Un tie-break con bots, unos 5 minutos"], "quickOnline": ["Join a court now, bots fill the empty places", "Entra já num campo, os bots ocupam os lugares vazios", "Entra ya en una pista, los bots ocupan los huecos"], "friends": ["Play with friends", "Jogar com amigos", "Jugar con amigos"], "friendsNote": ["Your own court. Invite up to three", "O teu campo. Convida até três", "Tu pista. Invita hasta tres"], "invite": ["Invite", "Convidar", "Invitar"], "training": ["Training", "Treino", "Entrenamiento"], "trainingNote": ["Drills for your real game", "Exercícios para o teu jogo real", "Ejercicios para tu juego real"], "tournament": ["Tournament", "Torneio", "Torneo"], "tournamentNote": ["Three rounds, each one harder", "Três rondas, cada uma mais difícil", "Tres rondas, cada una más difícil"], "racket": ["Racket", "Raquete", "Pala"], "profile": ["Progress", "Progresso", "Progreso"], "options": ["Options", "Opções", "Opciones"], "back": ["Back", "Voltar", "Volver"], "done": ["Done", "Pronto", "Listo"], "start": ["Start", "Começar", "Empezar"], "again_": ["Again", "Outra vez", "Otra vez"], "menu": ["Menu", "Menu", "Menú"], "resume": ["Keep playing", "Continuar", "Seguir"], "leave": ["Leave", "Sair", "Salir"], "next": ["Next", "Seguinte", "Siguiente"], "level": ["Level", "Nível", "Nivel"], "opponents": ["Opponents", "Adversários", "Rivales"], "venue": ["Venue", "Local", "Sede"], "format": ["Format", "Formato", "Formato"], "deuce": ["At 40-40", "Aos 40-40", "Con 40-40"], "side": ["Your side", "O teu lado", "Tu lado"], "partner": ["Partner", "Parceiro", "Pareja"], "bot1": ["Beginner", "Iniciante", "Principiante"], "bot2": ["Club", "Clube", "Club"], "bot3": ["Advanced", "Avançado", "Avanzado"], "bot4": ["Pro", "Pro", "Pro"], "patient": ["Patient defender", "Defensor paciente", "Defensor paciente"], "net": ["Net controller", "Dono da rede", "Dueño de la red"], "smasher": ["Power smasher", "Rematador", "Rematador"], "lobber": ["Lob specialist", "Especialista do balão", "Especialista del globo"], "left": ["Left, more attacking", "Esquerda, mais ataque", "Izquierda, más ataque"], "right": ["Right, more control", "Direita, mais controlo", "Derecha, más control"], "tiebreak": ["Tie-break to 7", "Tie-break até 7", "Tie-break a 7"], "short": ["First to 3 games", "Primeiro a 3 jogos", "Primero a 3 juegos"], "set": ["One set", "Um set", "Un set"], "fullSuper": ["2 sets + tie-break to 10", "2 sets + tie-break até 10", "2 sets + tie-break a 10"], "full": ["Best of 3 sets", "Melhor de 3 sets", "Al mejor de 3 sets"], "star": ["Star Point", "Star Point", "Star Point"], "golden": ["Golden Point", "Ponto de ouro", "Punto de oro"], "advantage": ["Advantage", "Vantagem", "Ventaja"], "club": ["Indoor club", "Clube interior", "Club cubierto"], "sunset": ["Sunset beach", "Praia ao pôr do sol", "Playa al atardecer"], "rooftop": ["Rooftop", "Terraço na cidade", "Azotea"], "arena": ["Tournament arena", "Arena de torneio", "Estadio de torneo"], "serveHow": ["Hold: drop the ball. Let go: hit it at the top of its bounce", "Segura: larga a bola. Solta: bate no ponto mais alto do ressalto", "Mantén: suelta la bola. Suelta: golpea en lo alto del bote"], "first": ["First serve", "Primeiro serviço", "Primer saque"], "second": ["Second serve", "Segundo serviço", "Segundo saque"], "yourServe": ["Your serve", "O teu serviço", "Tu saque"], "youReceive": ["You receive. Let it bounce", "Recebes tu. Deixa bater", "Restas tú. Déjala botar"], "fault": ["Fault", "Falta", "Falta"], "let": ["Let: serve again", "Let: repete o serviço", "Let: se repite el saque"], "out_": ["Out", "Fora", "Fuera"], "pointUs": ["Your point", "Ponto vosso", "Punto vuestro"], "pointThem": ["Their point", "Ponto deles", "Punto de ellos"], "game": ["Game", "Jogo", "Juego"], "setWon": ["Set", "Set", "Set"], "ends": ["Change ends", "Troca de campo", "Cambio de lado"], "win": ["You win!", "Vitória!", "¡Victoria!"], "lose": ["Good fight", "Boa luta", "Buen partido"], "matchPoint": ["Match point", "Match point", "Punto de partido"], "deciding": ["Deciding point", "Ponto decisivo", "Punto decisivo"], "chooseSide": ["Deciding point. Where do you receive?", "Ponto decisivo. Onde recebem?", "Punto decisivo. ¿Dónde restáis?"], "toLeft": ["Left", "Esquerda", "Izquierda"], "toRight": ["Right", "Direita", "Derecha"], "early": ["Early", "Cedo", "Pronto"], "late": ["Late", "Tarde", "Tarde"], "perfect": ["Perfect", "Perfeito", "Perfecto"], "shots": ["Shots", "Pancadas", "Golpes"], "best": ["Best", "Recorde", "Récord"], "missed": ["Missed: get closer, or let go a little before the ball arrives", "Falhou: aproxima-te, ou solta um pouco antes de a bola chegar", "Fallo: acércate, o suelta un poco antes de que llegue la bola"], "hold": ["Hold", "Segura", "Mantén"], "lobKey": ["Lob", "Balão", "Globo"], "touchKey": ["Touch", "Toque", "Toque"], "lookKey": ["Look back", "Ver atrás", "Mirar atrás"], "streak": ["in a row", "seguidas", "seguidas"], "us": ["Us", "Nós", "Nosotros"], "them": ["Them", "Eles", "Ellos"], "you": ["You", "Tu", "Tú"], "left_": ["left. A bot takes the place", "saiu. Um bot ocupa o lugar", "salió. Un bot ocupa su sitio"], "waiting": ["Waiting for players. A bot takes each empty place", "À espera de jogadores. Cada lugar vazio fica com um bot", "Esperando jugadores. Un bot ocupa cada hueco"], "courts": ["Courts open now", "Campos abertos agora", "Pistas abiertas ahora"], "noCourts": ["No open courts yet. Start one with Quick match", "Ainda não há campos abertos. Abre um com Jogo rápido", "Aún no hay pistas abiertas. Abre una con Partido rápido"], "join": ["Join", "Entrar", "Entrar"], "watch": ["Watch", "Assistir", "Ver"], "watching": ["Watching", "A assistir", "Mirando"], "courtFull": ["That court is full", "Esse campo está cheio", "Esa pista está llena"], "saveOff": ["Saving is not working right now. Progress from this visit will not be kept", "De momento não é possível guardar. O progresso desta visita não fica guardado", "Ahora no se puede guardar. El progreso de esta visita no se conservará"], "nextSoon": ["Next match in a few seconds", "Próximo jogo dentro de segundos", "Próximo partido en unos segundos"], "solo": ["Match with bots", "Jogo com bots", "Partido con bots"], "newFriend": ["joined", "entrou", "entró"], "howTouch1": ["Left thumb: move", "Polegar esquerdo: mover", "Pulgar izquierdo: moverte"], "howTouch2": ["Right side: hold, slide to aim, let go to hit", "Lado direito: segura, desliza para apontar, solta para bater", "Lado derecho: mantén, desliza para apuntar, suelta para golpear"], "howTouch3": ["Quick flick up: lob", "Gesto rápido para cima: balão", "Gesto rápido hacia arriba: globo"], "pick": ["Choose", "Escolher", "Elegir"], "howPad1": ["Left stick: move. Right stick: aim", "Manípulo esquerdo: mover. Direito: apontar", "Stick izquierdo: moverte. Derecho: apuntar"], "howPad2": ["R2 (RT): hold, let go to hit", "R2 (RT): segura, solta para bater", "R2 (RT): mantén, suelta para golpear"], "howPad3": ["R1 (RB): lob. L2 (LT): touch. L1 (LB): look back", "R1 (RB): balão. L2 (LT): toque. L1 (LB): ver atrás", "R1 (RB): globo. L2 (LT): toque. L1 (LB): mirar atrás"], "howPad4": ["Options button: menu", "Botão Options: menu", "Botón Options: menú"], "howKeys1": ["W A S D: move", "W A S D: mover", "W A S D: moverte"], "howKeys2": ["Left click: hold, aim with the mouse, let go to hit", "Botão esquerdo: segura, aponta com o rato, solta para bater", "Clic izquierdo: mantén, apunta con el ratón, suelta para golpear"], "howKeys3": ["Right click: lob. Shift: touch. Q: look back", "Botão direito: balão. Shift: toque. Q: ver atrás", "Clic derecho: globo. Shift: toque. Q: mirar atrás"], "howRing": ["Stand on the ring. Let go when the ball reaches you", "Põe-te no anel. Solta quando a bola chega a ti", "Ponte en el anillo. Suelta cuando la bola te llegue"], "o_mode": ["Help", "Ajuda", "Ayuda"], "o_tracking": ["Eyes follow the ball", "Olhos seguem a bola", "Seguir la bola"], "o_fov": ["Field of view", "Campo de visão", "Campo de visión"], "o_vignette": ["Darken edges when turning", "Escurecer margens ao virar", "Oscurecer bordes al girar"], "o_shake": ["Camera bob", "Balanço da câmara", "Vaivén de cámara"], "o_hand": ["Racket hand", "Mão da raquete", "Mano de la pala"], "o_colours": ["Colours", "Cores", "Colores"], "o_cue": ["Timing cue", "Sinal de tempo", "Señal de tiempo"], "o_sound": ["Sound", "Som", "Sonido"], "o_language": ["Language", "Idioma", "Idioma"], "o_replays": ["Match intro and replays", "Entrada e repetições", "Entrada y repeticiones"], "replay": ["Replay", "Repetição", "Repetición"], "skip": ["Tap to skip", "Toca para saltar", "Toca para saltar"], "o_quality": ["Graphics", "Gráficos", "Gráficos"], "o_dot": ["Centre dot", "Ponto central", "Punto central"], "assisted": ["Assisted", "Assistido", "Asistido"], "advanced": ["Advanced", "Avançado", "Avanzado"], "full_": ["Fully", "Totalmente", "Del todo"], "soft_": ["Gently", "Suavemente", "Suave"], "off": ["Off", "Desligado", "No"], "on": ["On", "Ligado", "Sí"], "rightHand": ["Right", "Direita", "Derecha"], "leftHand": ["Left", "Esquerda", "Izquierda"], "normal": ["Standard", "Normal", "Normal"], "redgreen": ["Red-green safe", "Seguro vermelho-verde", "Seguro rojo-verde"], "blueyellow": ["Blue-yellow safe", "Seguro azul-amarelo", "Seguro azul-amarillo"], "contrast": ["High contrast", "Alto contraste", "Alto contraste"], "auto": ["Automatic", "Automático", "Automático"], "low": ["Low", "Baixo", "Bajo"], "high": ["High", "Alto", "Alto"], "low_": ["Low", "Baixo", "Bajo"], "forehand": ["Forehand", "Direita", "Derecha"], "backhand": ["Backhand", "Esquerda", "Revés"], "slice": ["Slice", "Cortada", "Cortada"], ["return"]: ["Return", "Resposta", "Resto"], "volley": ["Volley", "Vólei", "Volea"], "block": ["Block volley", "Vólei de bloqueio", "Volea de bloqueo"], "half": ["Half-volley", "Meio vólei", "Bote pronto"], "serveFlat": ["Flat serve", "Serviço plano", "Saque plano"], "serveSlice": ["Slice serve", "Serviço cortado", "Saque cortado"], "lob": ["Lob", "Balão", "Globo"], "chiquita": ["Chiquita", "Chiquita", "Chiquita"], "drop": ["Drop shot", "Amortie", "Dejada"], "counterDrop": ["Counter-drop", "Contra-amortie", "Contradejada"], "backExit": ["Off the back glass", "Saída do vidro de fundo", "Salida de pared de fondo"], "sideExit": ["Off the side glass", "Saída do vidro lateral", "Salida de pared lateral"], "doubleExit": ["Off the double glass", "Saída de parede dupla", "Salida de doble pared"], "bajada": ["Bajada", "Bajada", "Bajada"], "contrapared": ["Contrapared", "Contraparede", "Contrapared"], "bandeja": ["Bandeja", "Bandeja", "Bandeja"], "vibora": ["Víbora", "Víbora", "Víbora"], "rulo": ["Rulo", "Rulo", "Rulo"], "smash": ["Flat smash", "Remate plano", "Remate plano"], "kick": ["Kick smash", "Remate com efeito", "Remate liftado"], "x3": ["Smash x3", "Remate por 3", "Remate por 3"], "x4": ["Smash x4", "Remate por 4", "Remate por 4"], "recovery": ["Recovery from outside", "Recuperação por fora", "Recuperación por fuera"], "drop_": ["", "", ""], "secondBounce": ["Second bounce", "Segundo ressalto", "Segundo bote"], "out": ["Out", "Fora", "Fuera"], "wallFirst": ["Wall before the ground", "Parede antes do chão", "Pared antes que suelo"], "ownMesh": ["Your own mesh is not allowed", "A tua própria rede metálica não vale", "Tu propia reja no vale"], "ownGround": ["It did not get over", "Não passou", "No pasó"], "cameBack": ["Back over the net untouched", "Voltou a passar a rede sem toque", "Volvió a pasar la red sin tocarla"], "outOfReach": ["Out of the court", "Saiu do campo", "Se fue de la pista"], "outOfCourt": ["Out of the court", "Saiu do campo", "Se fue de la pista"], "ace": ["Ace", "Ás", "Saque directo"], "body": ["The ball touched a player", "A bola tocou num jogador", "La bola tocó a un jugador"], "netTouch": ["Touched the net", "Tocou na rede", "Tocó la red"], "doubleHit": ["Hit twice", "Dois toques", "Doble golpe"], "reachOver": ["Hit before it crossed the net", "Bateu antes de a bola passar a rede", "Golpeó antes de que pasara la red"], "returnVolley": ["The serve must bounce first", "O serviço tem de bater primeiro", "El saque debe botar antes"], "wrongReceiver": ["Not the receiver", "Não era o recebedor", "No era el restador"], "outsideNotAllowed": ["Play outside is off", "Jogo fora do campo desligado", "Juego exterior desactivado"], "racketDropped": ["Dropped racket", "Raquete caída", "Pala caída"], "doubleFault": ["Double fault", "Dupla falta", "Doble falta"], "serveNoBounce": ["Let the ball bounce first", "Deixa a bola bater primeiro", "Deja botar la bola antes"], "serveTwice": ["It bounced twice. Hold again to drop it", "Bateu duas vezes. Segura de novo", "Botó dos veces. Mantén otra vez"], "serveHigh": ["Hit it at or below the waist", "Bate à altura da cintura ou abaixo", "Golpea a la altura de la cintura o por debajo"], "serveFoot": ["Stay behind the service line", "Fica atrás da linha de serviço", "Quédate detrás de la línea de saque"], "serveCross": ["The ball crossed the service line", "A bola passou a linha de serviço", "La bola pasó la línea de saque"], "serveCentre": ["Stay on your side of the centre line", "Fica do teu lado da linha central", "Quédate en tu lado de la línea central"], "serveFar": ["Too far from the ball", "Longe demais da bola", "Demasiado lejos de la bola"], "serveNet": ["Net", "Rede", "Red"], "serveOut": ["Outside the box", "Fora da caixa", "Fuera del cuadro"], "serveShort": ["It did not cross the net", "Não passou a rede", "No pasó la red"], "serveWall": ["Wall before the bounce", "Parede antes do ressalto", "Pared antes del bote"], "serveMesh": ["Touched the mesh", "Tocou na rede metálica", "Tocó la reja"], "g_glass": ["The glass", "O vidro", "El cristal"], "g_net": ["The net", "A rede", "La red"], "g_air": ["Overhead", "Por cima da cabeça", "Por arriba"], "g_tactic": ["Serve and defence", "Serviço e defesa", "Saque y defensa"], "g_head": ["The head", "A cabeça", "La cabeza"], "k_read": ["Reading", "Leitura", "Lectura"], "k_glass": ["Glass", "Vidro", "Cristal"], "k_net": ["Net", "Rede", "Red"], "k_air": ["Overhead", "Alto", "Por arriba"], "k_lob": ["Lob and chiquita", "Balão e chiquita", "Globo y chiquita"], "k_serve": ["Serve and return", "Serviço e resposta", "Saque y resto"], "k_mind": ["Decisions", "Decisões", "Decisiones"], "k_reflex": ["Reflexes", "Reflexos", "Reflejos"], "session": ["Rest-day session", "Sessão de dia de descanso", "Sesión de descanso"], "s_quick": ["5 minutes", "5 minutos", "5 minutos"], "s_full": ["10 minutes", "10 minutos", "10 minutos"], "s_deep": ["15 minutes", "15 minutos", "15 minutos"], "s_mine": ["For your weak spots", "Para os teus pontos fracos", "Para tus puntos débiles"], "sessionNote": ["Eyes and decisions, no sweat. It adds to court practice and does not replace it", "Olhos e decisões, sem suor. Junta-se ao treino no campo, não o substitui", "Ojos y decisiones, sin sudar. Suma al entreno en pista, no lo sustituye"], "sessionDone": ["Session done", "Sessão feita", "Sesión hecha"], "takeToCourt": ["Take this to the court", "Leva isto para o campo", "Llévate esto a la pista"], "allDrills": ["All drills", "Todos os exercícios", "Todos los ejercicios"], "d_back": ["Back glass", "Vidro de fundo", "Pared de fondo"], "h_back": ["Let it pass, turn with it, meet it as it comes back off the glass", "Deixa passar, roda com ela, bate quando volta do vidro", "Déjala pasar, gira con ella y golpéala cuando vuelve del cristal"], "d_side": ["Side glass", "Vidro lateral", "Pared lateral"], "h_side": ["It bounces, then leaves the side glass towards the middle. Give it space", "Bate no chão e sai do vidro lateral para o meio. Dá-lhe espaço", "Bota y sale de la pared lateral hacia el centro. Dale espacio"], "d_corner": ["Double glass", "Parede dupla", "Doble pared"], "h_corner": ["Side glass, then back glass. Turn early and wait for the second one", "Vidro lateral, depois o de fundo. Roda cedo e espera pelo segundo", "Lateral y luego fondo. Gira pronto y espera al segundo"], "d_bajada": ["Bajada", "Bajada", "Bajada"], "h_bajada": ["A lob comes high off the back glass. Meet it above the shoulder and hold for power", "Um balão sai alto do vidro. Bate acima do ombro e segura para dar força", "Un globo sale alto del cristal. Golpea por encima del hombro y mantén para dar fuerza"], "d_contrapared": ["Contrapared", "Contraparede", "Contrapared"], "h_contrapared": ["It dies behind you. Hit it into your own glass and over the net", "Morre atrás de ti. Bate contra o teu vidro, por cima da rede", "Muere detrás de ti. Golpéala contra tu cristal y por encima de la red"], "d_volley": ["Deep volleys", "Vóleis fundos", "Voleas profundas"], "h_volley": ["Short swing, before the bounce. Aim for the corners, past the service line", "Gesto curto, antes do ressalto. Aponta aos cantos, para lá da linha", "Gesto corto, antes del bote. Apunta a las esquinas, pasada la línea"], "d_dropvolley": ["Drop volley", "Amortie de vólei", "Dejada de volea"], "h_dropvolley": ["Hold Touch and let go early: soft, just over the net", "Segura Toque e solta cedo: suave, logo após a rede", "Mantén Toque y suelta pronto: suave, justo tras la red"], "d_reflex": ["Net reflexes", "Reflexos na rede", "Reflejos en la red"], "h_reflex": ["Every ball is faster. Three misses and it ends", "Cada bola é mais rápida. Três falhas e acaba", "Cada bola es más rápida. Tres fallos y se acaba"], "d_bandeja": ["Bandeja", "Bandeja", "Bandeja"], "h_bandeja": ["Do not smash. A short hold sends it deep and keeps you at the net", "Não remates. Segurar pouco manda-a funda e mantém-te na rede", "No remates. Mantén poco: va profunda y sigues en la red"], "d_vibora": ["Víbora", "Víbora", "Víbora"], "h_vibora": ["Hold a little longer: side spin that bites after the glass", "Segura um pouco mais: efeito lateral que morde depois do vidro", "Mantén un poco más: efecto lateral que muerde tras el cristal"], "d_smash": ["Finish it", "Acaba o ponto", "Define"], "h_smash": ["Short lob, full hold. Aim wide for x3, straight for x4", "Balão curto, força toda. Aponta ao lado para x3, em frente para x4", "Globo corto, a tope. Apunta abierto para por 3, recto para por 4"], "d_lob": ["The lob", "O balão", "El globo"], "h_lob": ["Send it high and deep. It has to land past the service line", "Alto e fundo. Tem de cair para lá da linha de serviço", "Alto y profundo. Debe caer pasada la línea de saque"], "d_chiquita": ["Chiquita", "Chiquita", "Chiquita"], "h_chiquita": ["Touch and a short hold: slow and low, at their feet. Then go forward", "Toque e segura pouco: lenta e baixa, aos pés. Depois avança", "Toque y poco tiempo: lenta y baja, a los pies. Luego sube"], "d_return": ["Return of serve", "Resposta ao serviço", "Resto"], "h_return": ["Let it bounce. Often it is easier after the glass", "Deixa bater. Muitas vezes é mais fácil depois do vidro", "Déjala botar. A menudo es más fácil tras el cristal"], "d_serve": ["Serve to the glass", "Serviço ao vidro", "Saque al cristal"], "h_serve": ["Aim at the side glass, near the corner of the box", "Aponta ao vidro lateral, perto do canto da caixa", "Apunta al cristal lateral, cerca de la esquina del cuadro"], "d_read1": ["Read the back glass", "Ler o vidro de fundo", "Leer la pared de fondo"], "h_read1": ["The ball vanishes at the bounce. Go where you would hit it", "A bola desaparece no ressalto. Vai para onde lhe baterias", "La bola desaparece al botar. Ve a donde la golpearías"], "d_read2": ["Read side and corner", "Ler lateral e canto", "Leer lateral y esquina"], "h_read2": ["Harder: side glass, sometimes both. The angle in tells you the angle out", "Mais difícil: vidro lateral, às vezes os dois. O ângulo de entrada diz o de saída", "Más difícil: lateral, a veces doble. El ángulo de entrada dice el de salida"], "d_decide": ["Which shot?", "Que pancada?", "¿Qué golpe?"], "h_decide": ["Look at the ball and at all four players, then choose. Fast answers earn more", "Olha para a bola e para os quatro jogadores e escolhe. Respostas rápidas valem mais", "Mira la bola y a los cuatro jugadores y elige. Las respuestas rápidas valen más"], "d_place": ["Where to stand?", "Onde ficar?", "¿Dónde colocarte?"], "h_place": ["Four seconds to stand in the right place", "Quatro segundos para ficares no sítio certo", "Cuatro segundos para colocarte bien"], "d_rally": ["Rally with the coach", "Troca de bolas com o treinador", "Peloteo con el entrenador"], "h_rally": ["Keep the ball alive. How long can you go?", "Mantém a bola viva. Até onde chegas?", "Mantén la bola viva. ¿Hasta dónde llegas?"], "j_perfect": ["Perfect", "Perfeito", "Perfecto"], "j_good": ["Good", "Bom", "Bien"], "j_in": ["In", "Dentro", "Dentro"], "j_other": ["In, but another shot was asked for", "Dentro, mas era outra pancada", "Dentro, pero se pedía otro golpe"], "j_miss": ["Missed", "Falhou", "Fallo"], "j_close": ["Close", "Perto", "Cerca"], "j_far": ["Too far away", "Longe demais", "Demasiado lejos"], "j_right": ["Right choice", "Boa escolha", "Buena elección"], "j_ok": ["Possible", "Possível", "Posible"], "j_wrong": ["Think again", "Pensa outra vez", "Piénsalo otra vez"], "bestWas": ["Best:", "Melhor:", "Mejor:"], "a_lob": ["Deep lob", "Balão fundo", "Globo profundo"], "a_hard": ["Hit it hard", "Bater com força", "Pegar fuerte"], "a_drop": ["Drop shot", "Amortie", "Dejada"], "a_chiquita": ["Chiquita to the feet", "Chiquita aos pés", "Chiquita a los pies"], "a_smash": ["Smash", "Rematar", "Rematar"], "a_bandeja": ["Bandeja", "Bandeja", "Bandeja"], "a_glass": ["Let it go to the glass", "Deixar ir ao vidro", "Dejarla ir al cristal"], "a_volley": ["Volley now", "Vólei já", "Volea ya"], "a_deepsoft": ["Soft and deep", "Suave e fundo", "Suave y profundo"], "a_corner": ["Volley to the corner", "Vólei ao canto", "Volea a la esquina"], "a_middleback": ["Step back", "Recuar", "Ir atrás"], "a_contrapared": ["Contrapared", "Contraparede", "Contrapared"], "a_wait": ["Wait", "Esperar", "Esperar"], "a_deepup": ["Deep, then go to the net", "Fundo e subir à rede", "Profunda y subir a la red"], "a_bajada": ["Bajada", "Bajada", "Bajada"], "a_middle": ["Through the middle", "Pelo meio", "Por el medio"], "a_atbody": ["At the near player", "Ao jogador mais perto", "Al jugador cercano"], "w_s1": ["Both are close to the net and you have time. A deep lob takes the net from them.", "Estão os dois colados à rede e tens tempo. Um balão fundo tira-lhes a rede.", "Los dos están pegados a la red y tienes tiempo. Un globo profundo les quita la red."], "w_s2": ["They are still coming forward and the ball is low. Slow and at their feet, they must volley up.", "Ainda vêm a subir e a bola está baixa. Lenta e aos pés, têm de volear para cima.", "Aún están subiendo y la bola es baja. Lenta y a los pies, tendrán que volear hacia arriba."], "w_s3": ["Too far back for a winning smash. The bandeja keeps the net and gives them nothing.", "Longe demais para rematar a sério. A bandeja segura a rede e não oferece nada.", "Demasiado lejos para definir. La bandeja mantiene la red y no regala nada."], "w_s4": ["Short, high and close to the net: this is the one to finish.", "Curta, alta e perto da rede: é esta a que se acaba.", "Corta, alta y cerca de la red: esta es la que se define."], "w_s5": ["Fast and at shoulder height from the back: it will come off the glass slower and easier.", "Rápida e à altura do ombro, no fundo: sai do vidro mais lenta e mais fácil.", "Rápida y a la altura del hombro desde el fondo: saldrá del cristal más lenta y fácil."], "w_s6": ["Below the net you cannot attack. Give it depth and wait for a higher ball.", "Abaixo da rede não se ataca. Dá-lhe profundidade e espera por uma mais alta.", "Por debajo de la red no se ataca. Dale profundidad y espera una más alta."], "w_s7": ["A comfortable volley with both deep: the corner makes them play two walls. A drop is possible too.", "Vólei fácil com os dois atrás: o canto obriga-os a jogar duas paredes. O amortie também serve.", "Volea cómoda con los dos atrás: la esquina les obliga a jugar dos paredes. La dejada también sirve."], "w_s8": ["The ball is behind you and dying. Your own glass is the only way out.", "A bola está atrás de ti e a morrer. O teu vidro é a única saída.", "La bola está detrás y muriendo. Tu propio cristal es la única salida."], "w_s9": ["Nobody holds the net. Play deep and take it, together with your partner.", "Ninguém tem a rede. Joga fundo e conquista-a com o teu parceiro.", "Nadie tiene la red. Juega profundo y ve a por ella con tu pareja."], "w_s10": ["It came high off the back glass: attack downwards with a bajada.", "Saiu alta do vidro de fundo: ataca de cima para baixo com a bajada.", "Salió alta del cristal: ataca hacia abajo con la bajada."], "w_s11": ["The lob is deep and you are moving back. Control first, stay in front.", "O balão é fundo e estás a recuar. Primeiro controlo, sem perder a frente.", "El globo es profundo y vas hacia atrás. Primero control, sin perder la red."], "w_s12": ["They have opened the middle. A ball between two players also makes them hesitate.", "Abriram o meio. Uma bola entre dois jogadores ainda os faz hesitar.", "Han abierto el medio. Una bola entre dos jugadores además les hace dudar."], "w_p1": ["They are deep and your partner is at the net. Go up too: the pair moves together.", "Eles estão no fundo e o teu parceiro na rede. Sobe também: o par move-se junto.", "Están al fondo y tu pareja en la red. Sube tú también: la pareja se mueve junta."], "w_p2": ["They volley at the net. Get back with your partner, about a step inside the back glass.", "Eles voleiam na rede. Recua com o teu parceiro, a uns passos do vidro.", "Volean en la red. Retrocede con tu pareja, a unos pasos del cristal."], "w_p3": ["The ball is on the other side, so the pair slides across and closes the middle.", "A bola está do outro lado, por isso o par desliza e fecha o meio.", "La bola está al otro lado, así que la pareja se desplaza y cierra el centro."], "w_p4": ["An overhead is coming. Back early, so that you can still use the glass.", "Vem aí um golpe por cima. Recua cedo para ainda usares o vidro.", "Viene un golpe por arriba. Atrás pronto, para poder usar el cristal."], "w_p5": ["You have just served. Follow it to the net.", "Acabaste de servir. Segue o serviço até à rede.", "Acabas de sacar. Sigue el saque hasta la red."], "w_p6": ["The ball is across. Leave the side wall and cover the middle beside your partner.", "A bola está do outro lado. Larga a parede e cobre o meio ao lado do parceiro.", "La bola está al otro lado. Deja la pared y cubre el centro junto a tu pareja."], "xp": ["experience", "experiência", "experiencia"], "unlocked": ["Unlocked", "Desbloqueado", "Desbloqueado"], "unlockAt": ["Level", "Nível", "Nivel"], "today": ["Today", "Hoje", "Hoy"], "week": ["This week", "Esta semana", "Esta semana"], "weekNote": ["Two days of play fill the week. Rest is part of training", "Dois dias de jogo enchem a semana. Descansar faz parte do treino", "Dos días de juego llenan la semana. Descansar es parte del entreno"], "badges": ["Badges", "Medalhas", "Insignias"], "matches": ["Matches", "Jogos", "Partidos"], "wins": ["Wins", "Vitórias", "Victorias"], "winners": ["Winners", "Pontos ganhos", "Ganadores"], "errors": ["Errors", "Erros", "Errores"], "glassShots": ["Off the glass", "Depois do vidro", "Tras el cristal"], "longest": ["Longest rally", "Maior troca de bolas", "Peloteo más largo"], "fastest": ["Fastest", "Mais rápida", "Más rápida"], "ranking": ["Leaderboard", "Classificação", "Clasificación"], "skills": ["Your game", "O teu jogo", "Tu juego"], "notYet": ["Not trained yet", "Ainda por treinar", "Sin entrenar"], "t_win": ["Win a match", "Ganha um jogo", "Gana un partido"], "t_glass": ["Hit 12 balls off the glass", "Bate 12 bolas depois do vidro", "Golpea 12 bolas tras el cristal"], "t_lob": ["Play 8 lobs", "Faz 8 balões", "Juega 8 globos"], "t_bandeja": ["Play 6 bandejas", "Faz 6 bandejas", "Juega 6 bandejas"], "t_perfect": ["15 shots with perfect timing", "15 pancadas no tempo perfeito", "15 golpes con tiempo perfecto"], "t_rally": ["A rally of 12 shots", "Uma troca de 12 pancadas", "Un peloteo de 12 golpes"], "t_drill": ["Finish 2 drills", "Acaba 2 exercícios", "Termina 2 ejercicios"], "t_stars": ["Earn 4 stars in training", "Ganha 4 estrelas no treino", "Gana 4 estrellas entrenando"], "t_chiquita": ["Play 5 chiquitas", "Faz 5 chiquitas", "Juega 5 chiquitas"], "t_volley": ["Play 20 volleys", "Faz 20 vóleis", "Juega 20 voleas"], "b_first": ["First match", "Primeiro jogo", "Primer partido"], "b_win10": ["10 wins", "10 vitórias", "10 victorias"], "b_glass": ["Friend of the glass: 200 shots off the wall", "Amigo do vidro: 200 pancadas depois da parede", "Amigo del cristal: 200 golpes tras la pared"], "b_x3": ["Out by three", "Por três", "Por tres"], "b_x4": ["Out by four", "Por quatro", "Por cuatro"], "b_contra": ["Won a point after a contrapared", "Ponto ganho com contraparede", "Punto ganado con contrapared"], "b_rally": ["A rally of 25", "Troca de 25 pancadas", "Peloteo de 25"], "b_cup": ["Tournament winner", "Vencedor do torneio", "Ganador del torneo"], "b_reader": ["Glass reader: three stars in both reading drills", "Leitor do vidro: três estrelas nos dois exercícios", "Lector del cristal: tres estrellas en ambos ejercicios"], "b_reflex": ["30 reflex volleys", "30 vóleis de reflexo", "30 voleas de reflejo"], "b_outside": ["Hit it back from outside the court", "Devolveu de fora do campo", "La devolvió desde fuera de la pista"], "b_all": ["Every drill finished", "Todos os exercícios feitos", "Todos los ejercicios hechos"], "p_shape": ["Shape", "Forma", "Forma"], "p_weight": ["Weight", "Peso", "Peso"], "p_balance": ["Balance", "Balanço", "Balance"], "p_core": ["Core", "Núcleo", "Núcleo"], "p_face": ["Face", "Face", "Cara"], "p_surface": ["Surface", "Superfície", "Superficie"], "p_grip": ["Grip", "Punho", "Grip"], "p_colour": ["Colour", "Cor", "Color"], "p_second": ["Second colour", "Segunda cor", "Segundo color"], "p_pattern": ["Pattern", "Padrão", "Dibujo"], "p_finish": ["Finish", "Acabamento", "Acabado"], "p_guard": ["Edge guard", "Proteção", "Protector"], "p_cord": ["Cord", "Cordão", "Cordón"], "p_overgrip": ["Overgrip", "Overgrip", "Overgrip"], "p_sticker": ["Sticker", "Autocolante", "Pegatina"], "p_trail": ["Ball trail", "Rasto da bola", "Estela"], "round": ["Round", "Redonda", "Redonda"], "teardrop": ["Teardrop", "Gota", "Lágrima"], "diamond": ["Diamond", "Diamante", "Diamante"], "light": ["Light", "Leve", "Ligera"], "medium": ["Medium", "Média", "Media"], "heavy": ["Heavy", "Pesada", "Pesada"], "mid": ["Even", "Médio", "Medio"], "soft": ["Soft", "Macio", "Blando"], "mediumCore": ["Medium", "Médio", "Medio"], "hard": ["Hard", "Duro", "Duro"], "fibreglass": ["Fibreglass", "Fibra de vidro", "Fibra de vidrio"], "carbon": ["Carbon", "Carbono", "Carbono"], "aluminised": ["Aluminised", "Aluminizada", "Aluminizada"], "smooth": ["Smooth", "Lisa", "Lisa"], "sandy": ["Sandy", "Arenosa", "Arenosa"], "relief": ["3D relief", "Relevo 3D", "Relieve 3D"], "thin": ["Thin", "Fino", "Fino"], "standard": ["Standard", "Normal", "Normal"], "thick": ["Thick", "Grosso", "Grueso"], "clay": ["Clay", "Barro", "Arcilla"], "sea": ["Sea", "Mar", "Mar"], "lime": ["Lime", "Lima", "Lima"], "night": ["Night", "Noite", "Noche"], "coral": ["Coral", "Coral", "Coral"], "snow": ["Snow", "Neve", "Nieve"], "grape": ["Grape", "Uva", "Uva"], "gold": ["Gold", "Ouro", "Oro"], "ink": ["Ink", "Tinta", "Tinta"], "plain": ["Plain", "Simples", "Liso"], "stripe": ["Stripe", "Faixa", "Franja"], "split": ["Split", "Dividido", "Dividido"], "rings": ["Rings", "Anéis", "Anillos"], "wave": ["Wave", "Onda", "Ola"], "glassLines": ["Glass lines", "Linhas de vidro", "Líneas de cristal"], "matt": ["Matt", "Mate", "Mate"], "gloss": ["Gloss", "Brilhante", "Brillo"], "metal": ["Metal", "Metálico", "Metal"], "same": ["Same colour", "Mesma cor", "Mismo color"], "none": ["None", "Nenhum", "Ninguna"], "ball": ["Ball", "Bola", "Bola"], "bolt": ["Bolt", "Raio", "Rayo"], "star_": ["Star", "Estrela", "Estrella"], "crab": ["Crab", "Caranguejo", "Cangrejo"], "crown": ["Crown", "Coroa", "Corona"], "classic": ["Classic", "Clássico", "Clásico"], "ember": ["Ember", "Brasa", "Brasa"], "ribbon": ["Ribbon", "Fita", "Cinta"], "stars": ["Stars", "Estrelas", "Estrellas"], "power": ["Power", "Potência", "Potencia"], "control": ["Control", "Controlo", "Control"], "spin": ["Spin", "Efeito", "Efecto"], "sweet": ["Sweet spot", "Ponto doce", "Punto dulce"], "speed": ["Handling", "Manejo", "Manejo"], "racketNote": ["Each choice gives as much as it takes", "Cada escolha dá tanto quanto tira", "Cada elección da tanto como quita"], "feelTab": ["How it plays", "Como joga", "Cómo juega"], "lookTab": ["How it looks", "Como parece", "Cómo se ve"], "round1": ["Quarter-final", "Quartos de final", "Cuartos de final"], "round2": ["Semi-final", "Meia-final", "Semifinal"], "round3": ["Final", "Final", "Final"], "cupWon": ["You win the tournament!", "Ganhaste o torneio!", "¡Ganas el torneo!"], "cupLost": ["Out in this round. A new draw is ready", "Fora nesta ronda. Há um novo sorteio", "Fuera en esta ronda. Hay un nuevo cuadro"] };
  let Words_2 = [];
  Words_2.languages = ["en", "pt", "es"];
  Words_2.names = { "en": "English", "pt": "Português", "es": "Español" };
  Words_2.all = W;
  Words_2.get = function (key, language) {
    let w = get(W, key);
    if (!truthy(w)) {
      return key;
    }
    return get(w, ((language === "pt") ? 2 : ((language === "es") ? 3 : 1)));
  };
  return Words_2;
})();
