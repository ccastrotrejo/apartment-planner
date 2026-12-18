import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FixtureBuckets } from './fixtureBuilders';

/**
 * Builds a Breville Barista Pro (BES878BSS) espresso machine in fixture-local coordinates.
 *
 * Internally constructed in a right-handed machine frame `(mx, my, mz)`:
 * - `mx`: `-` = viewer's left, `+` = viewer's right (centered at `0`)
 * - `my`: `0` = countertop surface, `+16"` = top of bean hopper lid
 * - `mz`: `0` = recessed splash wall, `+` = forward toward viewer, `-` = rear water tank
 *
 * Translating by `(centerU, counterY, -splashV)` maps cleanly into `fixtureBuilders` coordinates
 * `(x = u, y = y, z = -v)` with unit determinant (preserving outward normals).
 */
export function buildEspressoMachine(
  b: FixtureBuckets,
  centerU: number,
  backV: number,
  counterY: number,
): void {
  const splashV = backV - 6.0;
  const tx = centerU;
  const ty = counterY;
  const tz = -splashV;

  const place = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    g.translate(tx, ty, tz);
    return g;
  };

  const mbox = (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    r = 0.12,
    segs = 3,
  ): THREE.BufferGeometry => {
    const w = Math.max(0.02, Math.abs(x1 - x0));
    const h = Math.max(0.02, Math.abs(y1 - y0));
    const d = Math.max(0.02, Math.abs(z1 - z0));
    const rad = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
    const g = rad > 0.015 ? new RoundedBoxGeometry(w, h, d, segs, rad) : new THREE.BoxGeometry(w, h, d);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return place(g);
  };

  const mcylY = (
    cx: number,
    cz: number,
    y0: number,
    y1: number,
    rBot: number,
    rTop = rBot,
    segs = 28,
  ): THREE.BufferGeometry => {
    const g = new THREE.CylinderGeometry(rTop, rBot, Math.max(0.02, y1 - y0), segs);
    g.translate(cx, (y0 + y1) / 2, cz);
    return place(g);
  };

  const mcylZ = (
    cx: number,
    cy: number,
    z0: number,
    z1: number,
    rBack: number,
    rFront = rBack,
    segs = 28,
  ): THREE.BufferGeometry => {
    const g = new THREE.CylinderGeometry(rFront, rBack, Math.max(0.02, z1 - z0), segs);
    g.rotateX(Math.PI / 2);
    g.translate(cx, cy, (z0 + z1) / 2);
    return place(g);
  };

  const mcylX = (
    x0: number,
    x1: number,
    cy: number,
    cz: number,
    rLeft: number,
    rRight = rLeft,
    segs = 28,
  ): THREE.BufferGeometry => {
    const g = new THREE.CylinderGeometry(rRight, rLeft, Math.max(0.02, x1 - x0), segs);
    g.rotateZ(-Math.PI / 2);
    g.translate((x0 + x1) / 2, cy, cz);
    return place(g);
  };

  const mtube = (
    pts: ReadonlyArray<readonly [number, number, number]>,
    radius: number,
    segs = 16,
    closed = false,
  ): THREE.BufferGeometry => {
    const vecs = pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(vecs, closed, 'catmullrom', 0.2);
    const g = new THREE.TubeGeometry(curve, Math.max(14, pts.length * 6), radius, segs, closed);
    return place(g);
  };

  const roundedRectShape = (x0: number, z0: number, x1: number, z1: number, r: number): THREE.Shape => {
    const rad = Math.min(r, (x1 - x0) * 0.48, (z1 - z0) * 0.48);
    const s = new THREE.Shape();
    s.moveTo(x0 + rad, z0);
    s.lineTo(x1 - rad, z0);
    s.quadraticCurveTo(x1, z0, x1, z0 + rad);
    s.lineTo(x1, z1 - rad);
    s.quadraticCurveTo(x1, z1, x1 - rad, z1);
    s.lineTo(x0 + rad, z1);
    s.quadraticCurveTo(x0, z1, x0, z1 - rad);
    s.lineTo(x0, z0 + rad);
    s.quadraticCurveTo(x0, z0, x0 + rad, z0);
    return s;
  };

  const extrudePlanY = (
    shape: THREE.Shape,
    y0: number,
    y1: number,
    bevel = 0,
    curveSegs = 22,
  ): THREE.BufferGeometry => {
    // Rotate -PI/2 around X maps shape (x, y_shape) -> (x, 0, -y_shape), so pass negated z bounds in shape
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.02, y1 - y0 - 2 * bevel),
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
      curveSegments: curveSegs,
    });
    g.rotateX(-Math.PI / 2);
    g.translate(0, y0 + bevel, 0);
    return place(g);
  };

  // ---------------------------------------------------------------------------
  // 1. Contoured matte-black base & corner feet + chrome lower trim + drip tray
  // ---------------------------------------------------------------------------
  // Rear base chassis & front corner foot pads with center arch cutout
  b.fixtureDark.push(
    extrudePlanY(roundedRectShape(-5.65, -5.05, 5.65, 5.75, 1.15), 0.54, 0.92, 0.04),
    mbox(-5.65, 0.0, -5.65, -2.65, 0.62, 5.05, 0.22),
    mbox(2.65, 0.0, -5.65, 5.65, 0.62, 5.05, 0.22),
    mbox(-2.85, 0.22, -5.65, -2.35, 0.62, 4.95, 0.14),
    mbox(2.35, 0.22, -5.65, 2.85, 0.62, 4.95, 0.14),
    // Center under-tray pull/support tab visible inside the arch shadow
    mbox(-1.35, 0.3, 2.6, 1.35, 0.58, 4.45, 0.12),
  );

  // Gleaming polished chrome wrap-around trim strip above the black feet
  b.espressoChrome.push(
    extrudePlanY(roundedRectShape(-5.92, -5.3, 5.92, 5.88, 1.32), 0.86, 1.2, 0.04),
  );

  // Brushed stainless steel drip tray housing (subtle upward flare from 1.18" to 3.18")
  {
    const g = new THREE.BoxGeometry(12.2, 2.0, 11.35, 28, 8, 22);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    const pos = g.getAttribute('position');
    const rPlan = 1.38;
    const hx = 6.1 - rPlan;
    const hz = 5.675 - rPlan;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const ix = Math.min(hx, Math.max(-hx, x));
      const iz = Math.min(hz, Math.max(-hz, z));
      const dx = x - ix;
      const dz = z - iz;
      const dLen = Math.hypot(dx, dz);
      if (dLen > 1e-6) {
        const scale = Math.min(1, Math.max(Math.abs(dx), Math.abs(dz)) / rPlan);
        x = ix + (dx / dLen) * rPlan * scale;
        z = iz + (dz / dLen) * rPlan * scale;
      }
      // Slight inward taper toward bottom chrome band (matches reference drip-tray silhouette)
      const tBot = Math.max(0, (1.0 - (y + 1.0)) / 2.0);
      const flare = 1 - 0.028 * tBot;
      x *= flare;
      if (z > 0) z *= flare;
      // Smooth top lip bevel
      if (y > 0.72) {
        const tb = (y - 0.72) / 0.28;
        x *= 1 - 0.012 * tb * tb;
        z *= 1 - 0.012 * tb * tb;
      }
      pos.setXYZ(i, x, y + 2.18, z - 0.22);
    }
    const welded = mergeVertices(g, 1e-4);
    g.dispose();
    welded.computeVertexNormals();
    b.espressoSteel.push(place(welded));
  }

  // Dark recessed drip well + 3-section slotted stainless drip tray grille
  b.fixtureDark.push(mbox(-5.3, 3.02, 0.55, 5.3, 3.19, 4.82, 0.04));
  b.espressoChrome.push(
    // Perimeter grille frame & 2 front-to-back divider ribs
    mbox(-5.42, 3.14, 0.48, 5.42, 3.23, 0.82, 0.03),
    mbox(-5.42, 3.14, 4.65, 5.42, 3.23, 4.98, 0.03),
    mbox(-5.42, 3.14, 0.48, -5.05, 3.23, 4.98, 0.03),
    mbox(5.05, 3.14, 0.48, 5.42, 3.23, 4.98, 0.03),
    mbox(-1.95, 3.14, 0.55, -1.58, 3.23, 4.9, 0.03),
    mbox(1.95, 3.14, 0.55, 2.32, 3.23, 4.9, 0.03),
  );
  for (let gz = 1.05; gz <= 4.45; gz += 0.34) {
    b.espressoChrome.push(mbox(-5.05, 3.15, gz, 5.05, 3.21, gz + 0.17, 0.02));
  }

  // ---------------------------------------------------------------------------
  // 2. Main rear tower, water tank, curved cove splash wall & rounded side cheeks
  // ---------------------------------------------------------------------------
  // Main rear stainless tower + flush rear water tank with dark hinged lid
  b.espressoSteel.push(
    extrudePlanY(roundedRectShape(-5.88, -0.15, 5.88, 3.85, 1.32), 3.05, 12.75, 0.06),
  );
  b.espressoHopper.push(
    extrudePlanY(roundedRectShape(-5.45, 3.85, 5.45, 5.75, 1.15), 1.25, 12.72, 0.04),
  );
  b.fixtureDark.push(
    extrudePlanY(roundedRectShape(-5.48, 3.82, 5.48, 5.78, 1.16), 12.7, 13.06, 0.05),
  );

  // Continuous stamped stainless splash wall with smooth concave cove fillet into drip tray
  {
    const coveR = 1.35;
    const s = new THREE.Shape();
    s.moveTo(0, 9.85);
    s.lineTo(0, 3.18 + coveR);
    s.absarc(coveR, 3.18 + coveR, coveR, Math.PI, Math.PI * 1.5, false);
    s.lineTo(coveR + 0.5, 3.18);
    s.lineTo(coveR + 0.5, 2.95);
    s.lineTo(-0.4, 2.95);
    s.lineTo(-0.4, 9.85);
    s.closePath();
    const splash = new THREE.ExtrudeGeometry(s, { depth: 10.2, bevelEnabled: false, curveSegments: 20 });
    // ExtrudeGeometry extrudes along +Z; rotateY(PI/2) maps (x_shape, y_shape, z_ext) -> (z_ext, y_shape, -x_shape)
    // Wait: we want x_shape -> +mz (+Z) and z_ext -> +mx (+X), so rotateY(-PI/2) then flip X, or map directly:
    const pos = splash.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const sx = pos.getX(i);
      const sy = pos.getY(i);
      const sz = pos.getZ(i);
      pos.setXYZ(i, sz - 5.1, sy, sx);
    }
    splash.computeVertexNormals();
    b.espressoChrome.push(place(splash));
  }

  // Left and right rounded vertical stainless side cheeks curving into the drip tray
  for (const dir of [-1, 1]) {
    const cx = dir * 5.38;
    const cheekPts: Array<[number, number, number]> = [
      [cx, 10.1, 0.52],
      [cx, 7.6, 0.48],
      [cx, 4.9, 0.62],
      [cx, 3.65, 1.18],
      [cx, 3.12, 2.05],
    ];
    const cheek = mtube(cheekPts, 0.56, 20);
    b.espressoSteel.push(cheek);
    b.espressoSteel.push(mbox(dir > 0 ? 4.88 : -5.88, 3.15, -0.3, dir > 0 ? 5.88 : -4.88, 10.1, 0.55, 0.38));
  }

  // ---------------------------------------------------------------------------
  // 3. Sculpted upper control head (curved lower lip + reveal seam + top cap)
  // ---------------------------------------------------------------------------
  {
    // Main fascia housing: mx in [-6.15..6.15], my in [9.90..12.72] (front lip bows down to 9.45"), mz in [-3.85..4.45]
    const w = 12.3;
    const h = 2.82;
    const d = 8.3;
    const g = new THREE.BoxGeometry(w, h, d, 40, 16, 26);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    const rPlan = 1.45;
    const hx = w / 2 - rPlan;
    const hz = d / 2 - rPlan;
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i); // -h/2 .. +h/2
      let z = pos.getZ(i); // -d/2 .. +d/2
      const ix = Math.min(hx, Math.max(-hx, x));
      const iz = Math.min(hz, Math.max(-hz, z));
      const dx = x - ix;
      const dz = z - iz;
      const dLen = Math.hypot(dx, dz);
      if (dLen > 1e-6) {
        const scale = Math.min(1, Math.max(Math.abs(dx), Math.abs(dz)) / rPlan);
        x = ix + (dx / dLen) * rPlan * scale;
        z = iz + (dz / dLen) * rPlan * scale;
      }

      const ny = y / (h / 2); // -1 .. +1
      const mz = z + 0.3; // -3.85 .. +4.45

      // Smooth bottom bevel & inward chin tuck on the overhanging front half
      if (ny < -0.45) {
        const tb = (-0.45 - ny) / 0.55; // 0..1 toward bottom
        const tuck = tb * tb;
        x *= 1 - 0.032 * tuck;
        if (mz > 0.2) {
          z -= 0.58 * tuck * Math.min(1, (mz - 0.2) / 3.5);
        }
      }
      // Subtle top edge micro-fillet at the horizontal reveal seam
      if (ny > 0.85) {
        const tt = (ny - 0.85) / 0.15;
        x *= 1 - 0.006 * tt * tt;
        z *= 1 - 0.006 * tt * tt;
      }
      // Signature Breville downward-sweeping front brow curve
      const frontFactor = Math.max(0, Math.min(1, (mz + 0.4) / 4.2));
      const botWeight = Math.max(0, (0.35 - ny) / 1.35);
      const arch = Math.cos(Math.min(1, Math.abs(x) / 5.95) * (Math.PI * 0.5));
      y -= 0.48 * frontFactor * botWeight * arch;

      pos.setXYZ(i, x, y + 11.31, mz);
    }
    const welded = mergeVertices(g, 1e-4);
    g.dispose();
    welded.computeVertexNormals();
    b.espressoSteel.push(place(welded));
  }

  // Dark horizontal reveal seam + rounded stainless top cap / cup-warming crown
  b.fixtureDark.push(
    extrudePlanY(roundedRectShape(-6.06, -4.37, 6.06, 3.82, 1.4), 12.7, 12.77, 0),
    // Dark recessed under-brow shadow plate
    extrudePlanY(roundedRectShape(-5.55, -3.55, 5.55, 0.2, 1.05), 9.48, 9.75, 0),
  );
  b.espressoSteel.push(
    extrudePlanY(roundedRectShape(-6.12, -4.42, 6.12, 3.9, 1.44), 12.76, 13.3, 0.22),
  );

  // Left grind-size dial & right steam/hot-water dial protruding from upper housing sides
  b.fixtureDark.push(
    mcylX(-6.2, -6.05, 11.45, 0.95, 0.84, 0.84, 26),
    mcylX(6.05, 6.2, 11.45, 0.95, 0.84, 0.84, 26),
  );
  b.espressoSteel.push(
    mcylX(-6.86, -6.12, 11.45, 0.95, 0.76, 0.81, 28),
    mcylX(6.12, 6.86, 11.45, 0.95, 0.81, 0.76, 28),
    // Horizontal selector ridge on right steam dial
    mbox(6.14, 11.34, 0.14, 6.9, 11.56, 1.76, 0.06),
  );

  // ---------------------------------------------------------------------------
  // 4. Front control panel: LCD screen, 3D buttons, rotary dial & silkscreen labels
  // ---------------------------------------------------------------------------
  const fz = 4.45;
  // Recessed backlit ice-blue LCD screen (-2.12..+1.58, 11.10..12.16) + chrome/steel bezel
  b.espressoChrome.push(
    mbox(-2.18, 11.05, fz - 0.06, 1.64, 12.21, fz + 0.035, 0.12),
  );
  b.fixtureDark.push(
    mbox(-2.12, 11.1, fz - 0.04, 1.58, 12.16, fz + 0.042, 0.08),
  );
  {
    const lcdPlane = new THREE.PlaneGeometry(3.64, 1.02);
    lcdPlane.translate(-0.27, 11.63, fz + 0.05);
    b.espressoLcd.push(place(lcdPlane));
  }

  // Domed spun-metal button helper so circular faces catch radial studio highlights
  const mbuttonZ = (cx: number, cy: number, zBase: number, rOuter: number, rInner: number) => {
    b.espressoChrome.push(mcylZ(cx, cy, zBase - 0.04, zBase + 0.075, rOuter, rOuter * 0.95, 28));
    const capPts = [
      new THREE.Vector2(0.005, 0.145),
      new THREE.Vector2(rInner * 0.55, 0.125),
      new THREE.Vector2(rInner, 0.085),
      new THREE.Vector2(rInner, 0.02),
    ];
    const cap = new THREE.LatheGeometry(capPts, 28);
    cap.rotateX(Math.PI / 2);
    cap.translate(cx, cy, zBase);
    b.espressoChrome.push(place(cap));
  };

  // POWER button (left of LCD) + lower control row (MENU/EXIT, GRIND AMOUNT dial, 1-CUP, 2-CUP)
  mbuttonZ(-3.82, 11.55, fz, 0.5, 0.4);
  mbuttonZ(-1.92, 10.28, fz, 0.21, 0.155);
  mbuttonZ(0.08, 10.3, fz, 0.34, 0.265);
  mbuttonZ(1.08, 10.3, fz, 0.34, 0.265);

  b.espressoChrome.push(
    mcylZ(-1.02, 10.36, fz - 0.04, fz + 0.1, 0.38, 0.36, 28),
    mcylZ(-1.02, 10.36, fz + 0.06, fz + 0.38, 0.29, 0.26, 28),
  );
  {
    const dialCapPts = [
      new THREE.Vector2(0.005, 0.45),
      new THREE.Vector2(0.15, 0.43),
      new THREE.Vector2(0.25, 0.38),
      new THREE.Vector2(0.25, 0.32),
    ];
    const dialCap = new THREE.LatheGeometry(dialCapPts, 26);
    dialCap.rotateX(Math.PI / 2);
    dialCap.translate(-1.02, 10.36, fz);
    b.espressoChrome.push(place(dialCap));
  }

  // Crisp silkscreen control labels + metallic "Breville" wordmark across front fascia
  {
    const fasciaDecal = new THREE.PlaneGeometry(9.3, 2.2);
    const uv = fasciaDecal.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      uv.setY(i, 0.57 + uv.getY(i) * 0.43);
    }
    fasciaDecal.translate(0, 10.85, fz + 0.022);
    b.espressoDecal.push(place(fasciaDecal));
  }

  // ---------------------------------------------------------------------------
  // 5. Top-left smoked conical bean hopper, dark roasted beans & matte black lid
  // ---------------------------------------------------------------------------
  const hx0 = -2.62;
  const hz0 = 0.55;

  // Matte-black base locking collar
  b.fixtureDark.push(
    mcylY(hx0, hz0, 13.18, 13.64, 1.88, 1.85, 32),
    mcylY(hx0, hz0, 13.58, 13.72, 1.72, 1.78, 32),
  );

  // Translucent smoked polycarbonate conical hopper wall
  {
    const hopperPts = [
      new THREE.Vector2(1.82, 13.58),
      new THREE.Vector2(2.68, 15.32),
      new THREE.Vector2(2.71, 15.68),
      new THREE.Vector2(2.63, 15.68),
      new THREE.Vector2(2.6, 15.32),
      new THREE.Vector2(1.75, 13.58),
    ];
    const hopper = new THREE.LatheGeometry(hopperPts, 38);
    hopper.translate(hx0, 0, hz0);
    b.espressoHopper.push(place(hopper));
  }

  // Dark inner bean shadow core + 78 individual roasted 3D beans pressed against the smoked hopper wall
  {
    const moundPts = [
      new THREE.Vector2(0.01, 13.65),
      new THREE.Vector2(1.58, 13.65),
      new THREE.Vector2(2.26, 14.98),
      new THREE.Vector2(1.75, 15.16),
      new THREE.Vector2(0.8, 15.24),
      new THREE.Vector2(0.01, 15.26),
    ];
    const mound = new THREE.LatheGeometry(moundPts, 28);
    mound.translate(hx0, 0, hz0);
    b.fixtureDark.push(place(mound));

    // Individual warm roasted coffee beans packed visibly behind the smoked hopper wall and across the top
    for (let i = 0; i < 78; i++) {
      const isWall = i < 54;
      const by = isWall ? 13.82 + (i / 54) * 1.32 : 15.08 + ((i * 17) % 24) * 0.01;
      const wallR = 1.66 + ((by - 13.65) / 1.55) * 0.78;
      const ring = isWall ? 0.96 - (i % 3) * 0.03 : 0.2 + ((i * 31) % 72) / 100;
      const rad = wallR * ring;
      const ang = i * 2.39996;
      const bean = new THREE.SphereGeometry(0.205, 10, 8);
      bean.scale(1.42, 0.82, 0.98);
      bean.rotateX(((i * 53) % 100) * 0.031);
      bean.rotateY(ang + 0.55);
      bean.rotateZ(((i * 29) % 100) * 0.025);
      bean.translate(hx0 + Math.cos(ang) * rad, by, hz0 + Math.sin(ang) * rad);
      b.espressoBeans.push(place(bean));
    }
  }

  // Overhanging matte-black hopper lid
  {
    const lidPts = [
      new THREE.Vector2(2.62, 15.63),
      new THREE.Vector2(2.86, 15.67),
      new THREE.Vector2(2.86, 15.8),
      new THREE.Vector2(2.68, 15.93),
      new THREE.Vector2(1.4, 15.99),
      new THREE.Vector2(0.01, 16.0),
    ];
    const lid = new THREE.LatheGeometry(lidPts, 38);
    lid.translate(hx0, 0, hz0);
    b.fixtureDark.push(place(lid));
  }

  // ---------------------------------------------------------------------------
  // 6. Under-brow: Magnetic tamper, grinder cradle, hot water spout, group head & portafilter
  // ---------------------------------------------------------------------------
  // Integrated magnetic tamper (far left under brow: black flared cone + chrome base disc)
  {
    const tx0 = -4.92;
    const tz0 = 2.42;
    const tampPts = [
      new THREE.Vector2(0.95, 8.62),
      new THREE.Vector2(0.92, 8.76),
      new THREE.Vector2(0.56, 9.18),
      new THREE.Vector2(0.48, 9.75),
      new THREE.Vector2(0.01, 9.75),
    ];
    const tampCone = new THREE.LatheGeometry(tampPts, 26);
    tampCone.translate(tx0, 0, tz0);
    b.fixtureDark.push(place(tampCone));
    b.espressoChrome.push(mcylY(tx0, tz0, 8.46, 8.63, 0.95, 0.95, 26));
  }

  // Grinder outlet collar & hands-free black portafilter cradle (center-left)
  {
    const gx = -2.28;
    const gz = 2.32;
    b.espressoChrome.push(
      mcylY(gx, gz, 8.68, 9.72, 1.36, 1.38, 30),
      // Lower silver catch chute beneath the black cradle
      mcylY(gx, gz - 0.05, 6.48, 7.12, 0.96, 1.12, 24),
    );
    b.fixtureDark.push(
      mcylY(gx, gz, 7.92, 8.7, 1.28, 1.33, 28),
      // Left & right flared portafilter cradle forks
      mbox(gx - 1.48, 7.05, gz - 0.45, gx - 0.85, 8.18, gz + 1.18, 0.18),
      mbox(gx + 0.85, 7.05, gz - 0.45, gx + 1.48, 8.18, gz + 1.18, 0.18),
      mbox(gx - 1.62, 7.05, gz + 0.55, gx - 0.95, 7.52, gz + 1.25, 0.16),
      mbox(gx + 0.95, 7.05, gz + 0.55, gx + 1.62, 7.52, gz + 1.25, 0.16),
      // Center dosing switch block
      mbox(gx - 0.88, 7.08, gz - 0.35, gx + 0.88, 7.98, gz + 0.98, 0.14),
      mbox(gx - 0.52, 7.22, gz + 0.88, gx + 0.52, 7.68, gz + 1.16, 0.08),
    );
  }

  // Angled hot-water outlet nozzle tucked between grind cradle and group head
  b.fixtureDark.push(
    mtube(
      [
        [-0.38, 9.58, 2.05],
        [-0.22, 8.85, 2.22],
      ],
      0.24,
      14,
    ),
  );
  b.espressoChrome.push(
    mtube(
      [
        [-0.25, 8.95, 2.2],
        [-0.14, 8.65, 2.28],
      ],
      0.27,
      14,
    ),
  );

  // Group head chrome collar + "INSERT — LOCK TIGHT" band + locked-in portafilter
  {
    const px = 1.62;
    const pz = 2.32;
    b.espressoChrome.push(
      mcylY(px, pz, 8.66, 9.72, 1.62, 1.64, 34),
      // Portafilter chrome filter basket + locking ears
      mcylY(px, pz, 7.52, 8.68, 1.05, 1.25, 30),
      mbox(px - 1.42, 8.38, pz - 0.32, px + 1.42, 8.64, pz + 0.32, 0.1),
      // Twin angled espresso spouts peeking underneath left & right of handle
      mtube(
        [
          [px - 0.35, 7.55, pz],
          [px - 0.78, 7.24, pz + 0.18],
        ],
        0.16,
        12,
      ),
      mtube(
        [
          [px + 0.35, 7.55, pz],
          [px + 0.78, 7.24, pz + 0.18],
        ],
        0.16,
        12,
      ),
      // Chrome neck connecting basket to black ergonomic handle
      mtube(
        [
          [px, 8.05, pz + 1.05],
          [px, 7.92, pz + 1.95],
        ],
        0.34,
        18,
      ),
    );

    // Curved "INSERT ─── LOCK TIGHT" graphic band wrapped onto the front of the chrome group collar
    const arcGeo = new THREE.CylinderGeometry(1.648, 1.648, 0.42, 28, 1, true, -0.82, 1.64);
    const uv = arcGeo.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      uv.setY(i, 0.04 + uv.getY(i) * 0.3);
    }
    arcGeo.translate(px, 8.95, pz);
    b.espressoDecal.push(place(arcGeo));

    // Sculpted black portafilter handle pointing forward (+Z, slight -6 deg downward angle)
    const hPts = [
      new THREE.Vector2(0.36, 0.0),
      new THREE.Vector2(0.44, 0.45),
      new THREE.Vector2(0.62, 1.85),
      new THREE.Vector2(0.69, 2.85),
      new THREE.Vector2(0.66, 3.18),
      new THREE.Vector2(0.54, 3.24),
    ];
    const handle = new THREE.LatheGeometry(hPts, 28);
    handle.rotateX(Math.PI / 2 + 0.09);
    const hzStart = pz + 1.88;
    const hyStart = 7.92;
    handle.translate(px, hyStart, hzStart);
    b.fixtureDark.push(place(handle));

    // Iconic convex polished silver/chrome end-cap medallion catching bright radial highlights
    const capZ = hzStart + 3.24 * Math.cos(0.09);
    const capY = hyStart - 3.24 * Math.sin(0.09);
    const capPts = [
      new THREE.Vector2(0.005, 0.17),
      new THREE.Vector2(0.28, 0.145),
      new THREE.Vector2(0.48, 0.075),
      new THREE.Vector2(0.555, 0.01),
      new THREE.Vector2(0.555, -0.06),
    ];
    const endCap = new THREE.LatheGeometry(capPts, 30);
    endCap.rotateX(Math.PI / 2 + 0.04);
    endCap.translate(px, capY, capZ);
    b.espressoChrome.push(place(endCap));
  }

  // ---------------------------------------------------------------------------
  // 7. Right articulated steam wand with black finger-loop grip & flared tip
  // ---------------------------------------------------------------------------
  {
    // Ball-joint collar under right brow + upper stainless tube
    b.espressoChrome.push(
      mcylY(4.62, 2.15, 9.38, 9.75, 0.34, 0.38, 20),
      mtube(
        [
          [4.62, 9.48, 2.15],
          [4.76, 8.85, 2.26],
          [4.96, 8.2, 2.36],
        ],
        0.17,
        16,
      ),
      // Lower stainless steam wand angling down and right + flared bulbous steam tip
      mtube(
        [
          [5.78, 7.52, 2.52],
          [6.42, 5.88, 2.7],
          [7.02, 4.28, 2.86],
        ],
        0.17,
        16,
      ),
      mtube(
        [
          [6.96, 4.44, 2.84],
          [7.08, 4.12, 2.89],
          [7.15, 3.92, 2.92],
        ],
        0.255,
        18,
      ),
    );

    // Molded matte-black ergonomic sleeve + open teardrop finger loop sticking out upper-right
    b.fixtureDark.push(
      mtube(
        [
          [4.88, 8.32, 2.34],
          [5.28, 7.9, 2.43],
          [5.82, 7.46, 2.53],
        ],
        0.26,
        16,
      ),
      mtube(
        [
          [5.48, 7.88, 2.46],
          [5.85, 8.62, 2.5],
          [6.38, 8.72, 2.54],
          [6.55, 8.22, 2.55],
          [6.18, 7.72, 2.54],
          [5.72, 7.55, 2.52],
        ],
        0.155,
        14,
        true,
      ),
    );
  }
}
