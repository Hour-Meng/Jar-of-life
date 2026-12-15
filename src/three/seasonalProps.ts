import * as THREE from 'three';

export interface SeasonalDiorama {
  group: THREE.Group;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

/**
 * Helper to track created geometries & materials for clean disposal on theme switches.
 */
class DioramaBuilder {
  public group = new THREE.Group();
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  public animatedFlames: { mesh: THREE.Object3D; light?: THREE.PointLight; phase: number; baseY: number }[] = [];
  public swayingObjects: { mesh: THREE.Object3D; phase: number; amp: number }[] = [];

  public geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  public mat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  public stdMat(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    return this.mat(new THREE.MeshStandardMaterial(params));
  }

  public addFlame(x: number, y: number, z: number, colorHex: string, lightIntensity = 0.85, scale = 1): void {
    const flameMat = this.mat(
      new THREE.MeshBasicMaterial({ color: colorHex }),
    );
    const flameGeo = this.geo(new THREE.ConeGeometry(0.045 * scale, 0.14 * scale, 8));
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(x, y, z);
    this.group.add(flame);

    let light: THREE.PointLight | undefined;
    if (lightIntensity > 0) {
      light = new THREE.PointLight(colorHex, lightIntensity, 4.2);
      light.position.set(x, y + 0.08, z);
      this.group.add(light);
    }

    this.animatedFlames.push({
      mesh: flame,
      light,
      phase: x * 2.1 + z * 1.7,
      baseY: y,
    });
  }

  public addPineTree(x: number, y: number, z: number, scale: number, snowy: boolean, decorated: boolean): void {
    const tree = new THREE.Group();
    tree.position.set(x, y, z);
    tree.scale.setScalar(scale);

    const trunkMat = this.stdMat({ color: '#4d3324', roughness: 0.9 });
    const pineMat = this.stdMat({ color: '#1e4a35', roughness: 0.82 });
    const snowMat = this.stdMat({ color: '#f2f6fa', roughness: 0.65 });

    const trunk = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.14, 0.2, 0.65, 10)), trunkMat);
    trunk.position.y = 0.32;
    trunk.castShadow = true;
    tree.add(trunk);

    const tiers = [
      { r: 0.92, h: 1.05, ty: 0.95 },
      { r: 0.72, h: 0.92, ty: 1.55 },
      { r: 0.48, h: 0.78, ty: 2.1 },
    ];

    for (const tier of tiers) {
      const cone = new THREE.Mesh(this.geo(new THREE.ConeGeometry(tier.r, tier.h, 12)), pineMat);
      cone.position.y = tier.ty;
      cone.castShadow = true;
      cone.receiveShadow = true;
      tree.add(cone);

      if (snowy) {
        const cap = new THREE.Mesh(
          this.geo(new THREE.ConeGeometry(tier.r * 0.72, tier.h * 0.46, 12)),
          snowMat,
        );
        cap.position.y = tier.ty + tier.h * 0.28;
        tree.add(cap);
      }
    }

    if (decorated) {
      const starMat = this.stdMat({
        color: '#ffd973',
        emissive: '#f5b841',
        emissiveIntensity: 0.9,
        roughness: 0.3,
      });
      const star = new THREE.Mesh(this.geo(new THREE.OctahedronGeometry(0.13, 0)), starMat);
      star.position.y = 2.58;
      tree.add(star);

      const orbColors = ['#d9463b', '#f2bd52', '#fff3cf'];
      for (let i = 0; i < 9; i++) {
        const angle = i * 2.15;
        const tierY = 0.78 + (i % 3) * 0.56;
        const ringR = 0.66 - (i % 3) * 0.16;
        const c = orbColors[i % orbColors.length];
        const orbMat = this.stdMat({
          color: c,
          emissive: c,
          emissiveIntensity: 0.65,
          roughness: 0.25,
        });
        const orb = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.065, 10, 10)), orbMat);
        orb.position.set(Math.cos(angle) * ringR, tierY, Math.sin(angle) * ringR);
        tree.add(orb);
      }
    }

    this.group.add(tree);
  }

  public addGiftBox(x: number, y: number, z: number, w: number, h: number, d: number, boxColor: string, ribbonColor: string, rotY = 0): void {
    const gift = new THREE.Group();
    gift.position.set(x, y + h / 2, z);
    gift.rotation.y = rotY;

    const boxMat = this.stdMat({ color: boxColor, roughness: 0.55 });
    const ribMat = this.stdMat({ color: ribbonColor, roughness: 0.35, metalness: 0.25 });

    const box = new THREE.Mesh(this.geo(new THREE.BoxGeometry(w, h, d)), boxMat);
    box.castShadow = true;
    box.receiveShadow = true;
    gift.add(box);

    const r1 = new THREE.Mesh(this.geo(new THREE.BoxGeometry(w + 0.02, h + 0.02, d * 0.18)), ribMat);
    const r2 = new THREE.Mesh(this.geo(new THREE.BoxGeometry(w * 0.18, h + 0.02, d + 0.02)), ribMat);
    gift.add(r1, r2);

    const bow1 = new THREE.Mesh(this.geo(new THREE.TorusGeometry(w * 0.14, 0.025, 8, 16)), ribMat);
    bow1.position.set(-w * 0.09, h / 2 + 0.03, 0);
    bow1.rotation.y = Math.PI / 4;
    const bow2 = new THREE.Mesh(this.geo(new THREE.TorusGeometry(w * 0.14, 0.025, 8, 16)), ribMat);
    bow2.position.set(w * 0.09, h / 2 + 0.03, 0);
    bow2.rotation.y = -Math.PI / 4;
    gift.add(bow1, bow2);

    this.group.add(gift);
  }

  public addSantaFigure(x: number, y: number, z: number, rotY = 0.25): void {
    const santa = new THREE.Group();
    santa.position.set(x, y, z);
    santa.rotation.y = rotY;

    const redMat = this.stdMat({ color: '#b8292b', roughness: 0.65 });
    const trimMat = this.stdMat({ color: '#f7f4ee', roughness: 0.8 });
    const skinMat = this.stdMat({ color: '#f2c6a7', roughness: 0.65 });
    const beltMat = this.stdMat({ color: '#1f1c1d', roughness: 0.45 });
    const goldMat = this.stdMat({ color: '#e6be5a', roughness: 0.3, metalness: 0.75 });

    // Boots
    const bootGeo = this.geo(new THREE.CylinderGeometry(0.11, 0.12, 0.16, 12));
    const leftBoot = new THREE.Mesh(bootGeo, beltMat);
    leftBoot.position.set(-0.13, 0.08, 0);
    const rightBoot = new THREE.Mesh(bootGeo, beltMat);
    rightBoot.position.set(0.13, 0.08, 0);
    santa.add(leftBoot, rightBoot);

    // Coat torso
    const coat = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.24, 0.34, 0.56, 16)), redMat);
    coat.position.y = 0.42;
    coat.castShadow = true;
    santa.add(coat);

    // White coat hem & belt
    const hem = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.32, 0.05, 10, 20)), trimMat);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = 0.17;
    santa.add(hem);

    const belt = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.285, 0.295, 0.09, 16)), beltMat);
    belt.position.y = 0.38;
    santa.add(belt);

    const buckle = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.11, 0.1, 0.05)), goldMat);
    buckle.position.set(0, 0.38, 0.27);
    santa.add(buckle);

    // Arms
    const armGeo = this.geo(new THREE.CylinderGeometry(0.075, 0.085, 0.34, 10));
    const leftArm = new THREE.Mesh(armGeo, redMat);
    leftArm.position.set(-0.31, 0.48, 0.04);
    leftArm.rotation.z = 0.45;
    const rightArm = new THREE.Mesh(armGeo, redMat);
    rightArm.position.set(0.32, 0.56, 0.08);
    rightArm.rotation.z = -0.85;
    santa.add(leftArm, rightArm);

    // Head & beard
    const head = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.18, 16, 16)), skinMat);
    head.position.y = 0.84;
    head.castShadow = true;
    santa.add(head);

    const beard = new THREE.Mesh(this.geo(new THREE.ConeGeometry(0.17, 0.28, 14)), trimMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 0.72, 0.08);
    santa.add(beard);

    // Santa hat + pom-pom
    const hatBrim = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.17, 0.045, 10, 18)), trimMat);
    hatBrim.rotation.x = Math.PI / 2;
    hatBrim.position.y = 0.96;
    santa.add(hatBrim);

    const hatCone = new THREE.Mesh(this.geo(new THREE.ConeGeometry(0.17, 0.36, 14)), redMat);
    hatCone.position.set(-0.02, 1.13, -0.02);
    hatCone.rotation.z = 0.18;
    santa.add(hatCone);

    const pom = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.055, 10, 10)), trimMat);
    pom.position.set(-0.06, 1.3, -0.03);
    santa.add(pom);

    this.group.add(santa);
  }

  public addSnowman(x: number, y: number, z: number): void {
    const sm = new THREE.Group();
    sm.position.set(x, y, z);
    const snowMat = this.stdMat({ color: '#f3f6fa', roughness: 0.75 });
    const scarfMat = this.stdMat({ color: '#b8322c', roughness: 0.65 });
    const carrotMat = this.stdMat({ color: '#e67e22', roughness: 0.5 });
    const darkMat = this.stdMat({ color: '#222428', roughness: 0.45 });

    const b1 = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.32, 16, 16)), snowMat);
    b1.position.y = 0.28;
    b1.castShadow = true;
    const b2 = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.22, 16, 16)), snowMat);
    b2.position.y = 0.72;
    b2.castShadow = true;
    const b3 = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.15, 16, 16)), snowMat);
    b3.position.y = 1.04;
    b3.castShadow = true;
    sm.add(b1, b2, b3);

    const scarf = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.15, 0.04, 8, 16)), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.9;
    sm.add(scarf);

    const nose = new THREE.Mesh(this.geo(new THREE.ConeGeometry(0.03, 0.14, 8)), carrotMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.04, 0.19);
    sm.add(nose);

    const brim = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 14)), darkMat);
    brim.position.y = 1.18;
    const crown = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 14)), darkMat);
    crown.position.y = 1.28;
    sm.add(brim, crown);

    this.group.add(sm);
  }

  public addPumpkin(x: number, y: number, z: number, radius: number, rotY = 0): void {
    const pumpkin = new THREE.Group();
    pumpkin.position.set(x, y + radius * 0.72, z);
    pumpkin.rotation.y = rotY;

    const skinMat = this.stdMat({ color: '#d9621e', roughness: 0.62 });
    const stemMat = this.stdMat({ color: '#3b4a2b', roughness: 0.85 });
    const glowMat = this.mat(new THREE.MeshBasicMaterial({ color: '#ffcb57' }));

    // Ribbed pumpkin lobes
    for (let i = 0; i < 6; i++) {
      const lobe = new THREE.Mesh(
        this.geo(new THREE.SphereGeometry(radius * 0.62, 12, 12)),
        skinMat,
      );
      const a = (i / 6) * Math.PI * 2;
      lobe.scale.set(0.85, 0.82, 0.85);
      lobe.position.set(Math.cos(a) * radius * 0.34, 0, Math.sin(a) * radius * 0.34);
      lobe.castShadow = true;
      pumpkin.add(lobe);
    }

    const stem = new THREE.Mesh(
      this.geo(new THREE.CylinderGeometry(radius * 0.1, radius * 0.16, radius * 0.45, 8)),
      stemMat,
    );
    stem.position.set(0, radius * 0.72, 0);
    stem.rotation.z = 0.18;
    pumpkin.add(stem);

    // Carved glowing eyes & smile triangles
    const eyeGeo = this.geo(new THREE.ConeGeometry(radius * 0.14, radius * 0.16, 3));
    const eyeL = new THREE.Mesh(eyeGeo, glowMat);
    eyeL.position.set(-radius * 0.26, radius * 0.15, radius * 0.78);
    const eyeR = new THREE.Mesh(eyeGeo, glowMat);
    eyeR.position.set(radius * 0.26, radius * 0.15, radius * 0.78);
    const grin = new THREE.Mesh(
      this.geo(new THREE.BoxGeometry(radius * 0.56, radius * 0.14, radius * 0.08)),
      glowMat,
    );
    grin.position.set(0, -radius * 0.18, radius * 0.78);
    pumpkin.add(eyeL, eyeR, grin);

    const light = new THREE.PointLight('#ff9438', 0.9, 3.6);
    light.position.set(0, 0.05, radius * 0.95);
    pumpkin.add(light);

    this.group.add(pumpkin);
  }

  public addLanternStand(x: number, y: number, z: number, height: number, lanternColor: string, glowColor: string): void {
    const stand = new THREE.Group();
    stand.position.set(x, y, z);

    const woodMat = this.stdMat({ color: '#2b1c17', roughness: 0.7 });
    const brassMat = this.stdMat({ color: '#d4a656', roughness: 0.35, metalness: 0.7 });
    const silkMat = this.stdMat({
      color: lanternColor,
      emissive: glowColor,
      emissiveIntensity: 0.75,
      roughness: 0.55,
    });

    const post = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.045, 0.06, height, 10)), woodMat);
    post.position.y = height / 2;
    post.castShadow = true;
    stand.add(post);

    const arm = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.62, 0.05, 0.05)), woodMat);
    arm.position.set(0.28, height - 0.06, 0);
    stand.add(arm);

    const lantern = new THREE.Group();
    lantern.position.set(0.55, height - 0.38, 0);

    const body = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.23, 16, 12)), silkMat);
    body.scale.set(1, 1.28, 1);
    lantern.add(body);

    const capTop = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12)), brassMat);
    capTop.position.y = 0.3;
    const capBot = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12)), brassMat);
    capBot.position.y = -0.3;
    const tassel = new THREE.Mesh(this.geo(new THREE.ConeGeometry(0.04, 0.22, 8)), brassMat);
    tassel.position.y = -0.42;
    lantern.add(capTop, capBot, tassel);

    const light = new THREE.PointLight(glowColor, 1.1, 4.5);
    lantern.add(light);

    stand.add(lantern);
    this.swayingObjects.push({ mesh: lantern, phase: x + z, amp: 0.06 });
    this.group.add(stand);
  }

  public addSakuraTree(x: number, y: number, z: number, scale: number): void {
    const tree = new THREE.Group();
    tree.position.set(x, y, z);
    tree.scale.setScalar(scale);

    const barkMat = this.stdMat({ color: '#453533', roughness: 0.9 });
    const petalMat = this.stdMat({ color: '#f2b8c6', roughness: 0.72 });
    const softMat = this.stdMat({ color: '#fae0e6', roughness: 0.7 });

    const trunk = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.11, 0.18, 1.5, 10)), barkMat);
    trunk.position.y = 0.75;
    trunk.rotation.z = -0.1;
    trunk.castShadow = true;
    tree.add(trunk);

    const branch = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.06, 0.1, 1.1, 8)), barkMat);
    branch.position.set(0.34, 1.45, 0);
    branch.rotation.z = -0.65;
    tree.add(branch);

    const puffs = [
      { x: 0.1, y: 1.9, z: 0.1, r: 0.62, m: petalMat },
      { x: -0.45, y: 1.75, z: -0.1, r: 0.5, m: softMat },
      { x: 0.62, y: 1.72, z: 0.18, r: 0.54, m: softMat },
      { x: 0.15, y: 2.28, z: -0.18, r: 0.48, m: petalMat },
    ];
    for (const p of puffs) {
      const blob = new THREE.Mesh(this.geo(new THREE.DodecahedronGeometry(p.r, 1)), p.m);
      blob.position.set(p.x, p.y, p.z);
      blob.scale.set(1.15, 0.72, 1.05);
      blob.castShadow = true;
      tree.add(blob);
    }

    this.group.add(tree);
  }

  public addMoonDisc(x: number, y: number, z: number, radius: number, color: string, crescent = false): void {
    const moonMat = this.mat(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    if (!crescent) {
      const moon = new THREE.Mesh(this.geo(new THREE.CircleGeometry(radius, 36)), moonMat);
      moon.position.set(x, y, z);
      this.group.add(moon);
      return;
    }

    // Build true crescent shape without any dark masking circle artifact
    const shape = new THREE.Shape();
    const r = radius;
    shape.absarc(0, 0, r, -Math.PI * 0.42, Math.PI * 0.62, false);
    const innerR = r * 0.84;
    const cx = r * 0.36;
    const cy = r * 0.14;
    const endPt = shape.getPoint(1);
    const startAngle = Math.atan2(endPt.y - cy, endPt.x - cx);
    const firstX = Math.cos(-Math.PI * 0.42) * r;
    const firstY = Math.sin(-Math.PI * 0.42) * r;
    const endAngle = Math.atan2(firstY - cy, firstX - cx);
    shape.absarc(cx, cy, innerR, startAngle, endAngle, true);
    shape.closePath();

    const crescentGeo = this.geo(new THREE.ShapeGeometry(shape, 32));
    const moon = new THREE.Mesh(crescentGeo, moonMat);
    moon.position.set(x, y, z);
    this.group.add(moon);
  }

  public buildForAtmosphere(atmosphereId: string, floorY: number): SeasonalDiorama {
    if (atmosphereId === 'event-christmas' || atmosphereId === 'event-solstice-winter') {
      // Sculpted pine trees, wrapped gift presents, Santa figure & snowman
      this.addPineTree(-3.4, floorY, -2.5, 1.25, true, true);
      this.addPineTree(3.3, floorY, -2.8, 1.4, true, true);
      this.addPineTree(-4.6, floorY, -0.4, 0.95, true, false);
      this.addSantaFigure(2.45, floorY, 0.65, -0.42);
      this.addSnowman(-2.55, floorY, 0.45);
      this.addGiftBox(1.85, floorY, 1.15, 0.56, 0.42, 0.56, '#b82c2c', '#f2c868', 0.25);
      this.addGiftBox(2.48, floorY, 1.38, 0.42, 0.34, 0.42, '#245e43', '#f2c868', -0.3);
      this.addGiftBox(-1.95, floorY, 1.1, 0.48, 0.36, 0.48, '#d99e3b', '#b82c2c', 0.4);
    } else if (atmosphereId === 'event-halloween') {
      // Glowing jack-o'-lanterns, clear sky crescent moon, wrought-iron lantern & gnarled trees
      this.addMoonDisc(-5.6, 5.4, -11.2, 1.05, '#f7d294', true);
      this.addPumpkin(-2.35, floorY, 0.95, 0.5, 0.45);
      this.addPumpkin(-3.0, floorY, 0.12, 0.35, 0.8);
      this.addPumpkin(2.45, floorY, 0.75, 0.46, -0.5);
      this.addLanternStand(3.15, floorY, -1.7, 3.2, '#e36b24', '#ffb14a');
      this.addLanternStand(-3.55, floorY, -1.9, 2.8, '#e36b24', '#ffb14a');

      const barkMat = this.stdMat({ color: '#2b2028', roughness: 0.92 });
      const waxMat = this.stdMat({ color: '#f2e8d5', roughness: 0.55 });
      for (const tx of [-4.4, 4.4]) {
        const trunk = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.11, 0.24, 3.3, 8)), barkMat);
        trunk.position.set(tx, floorY + 1.6, -3.2);
        trunk.rotation.z = tx < 0 ? -0.1 : 0.1;
        this.group.add(trunk);
        const limbA = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.04, 0.1, 1.7, 7)), barkMat);
        limbA.position.set(tx + (tx < 0 ? 0.55 : -0.55), floorY + 2.65, -3.1);
        limbA.rotation.z = tx < 0 ? -0.82 : 0.82;
        const limbB = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.035, 0.08, 1.35, 7)), barkMat);
        limbB.position.set(tx + (tx < 0 ? -0.42 : 0.42), floorY + 2.9, -3.2);
        limbB.rotation.z = tx < 0 ? 0.68 : -0.68;
        this.group.add(limbA, limbB);
      }

      // Warm cluster of Halloween vigil candles on the stone edge
      for (const [cx, cz, ch] of [
        [1.82, 1.25, 0.26],
        [2.05, 1.36, 0.18],
        [-1.85, 1.3, 0.22],
      ] as const) {
        const candle = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.055, 0.065, ch, 10)), waxMat);
        candle.position.set(cx, floorY + ch / 2, cz);
        this.group.add(candle);
        this.addFlame(cx, floorY + ch + 0.07, cz, '#ffbd4a', 0.45, 0.75);
      }
    } else if (atmosphereId === 'event-lunar-new-year') {
      this.addLanternStand(-2.85, floorY, -1.3, 3.1, '#cc2b24', '#ff7b3b');
      this.addLanternStand(2.55, floorY, -1.6, 3.3, '#cc2b24', '#ff7b3b');
      // Gold ingots & crimson envelopes on the tabletop
      const goldMat = this.stdMat({ color: '#f2c155', roughness: 0.28, metalness: 0.82 });
      const redEnvMat = this.stdMat({ color: '#bd2622', roughness: 0.55 });
      for (let i = 0; i < 3; i++) {
        const env = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.34, 0.03, 0.52)), redEnvMat);
        env.position.set(2.15 + i * 0.14, floorY + 0.02 + i * 0.032, 0.95);
        env.rotation.y = -0.35 + i * 0.25;
        this.group.add(env);
      }
      const ingot = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.2, 0.12, 0.16, 12)), goldMat);
      ingot.position.set(-2.1, floorY + 0.08, 1.1);
      ingot.scale.set(1.4, 1, 0.85);
      this.group.add(ingot);
    } else if (atmosphereId === 'event-hanami') {
      this.addSakuraTree(-3.4, floorY, -2.1, 1.35);
      this.addSakuraTree(3.5, floorY, -2.5, 1.2);
      // Traditional stone garden lantern
      const stoneMat = this.stdMat({ color: '#9c968e', roughness: 0.88 });
      const ped = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.14, 0.22, 0.65, 6)), stoneMat);
      ped.position.set(2.3, floorY + 0.32, 0.55);
      const box = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.28, 0.24, 0.28)), stoneMat);
      box.position.set(2.3, floorY + 0.76, 0.55);
      const roof = new THREE.Mesh(this.geo(new THREE.ConeGeometry(0.32, 0.2, 6)), stoneMat);
      roof.position.set(2.3, floorY + 0.98, 0.55);
      this.group.add(ped, box, roof);
      this.addFlame(2.3, floorY + 0.75, 0.55, '#ffd782', 0.75, 0.85);
    } else if (atmosphereId === 'event-dia-muertos') {
      // Velvet altar step, marigold bouquets & vigil candles
      const altarMat = this.stdMat({ color: '#381b3b', roughness: 0.8 });
      const marigoldMat = this.stdMat({ color: '#f28c22', roughness: 0.7 });
      const waxMat = this.stdMat({ color: '#f5efe1', roughness: 0.55 });
      const step = new THREE.Mesh(this.geo(new THREE.BoxGeometry(2.1, 0.35, 0.9)), altarMat);
      step.position.set(-2.9, floorY + 0.17, -1.4);
      step.rotation.y = 0.45;
      this.group.add(step);

      for (const cx of [-2.4, -2.85, 2.35, 2.75]) {
        const cz = cx < 0 ? -0.9 : 0.7;
        const candle = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.07, 0.08, 0.36, 12)), waxMat);
        candle.position.set(cx, floorY + 0.18, cz);
        this.group.add(candle);
        this.addFlame(cx, floorY + 0.43, cz, '#ffbe55', 0.8, 0.9);
      }

      for (let i = 0; i < 6; i++) {
        const flower = new THREE.Mesh(this.geo(new THREE.DodecahedronGeometry(0.14, 1)), marigoldMat);
        flower.position.set(-2.2 - (i % 3) * 0.32, floorY + 0.42 + Math.floor(i / 3) * 0.14, -1.25);
        this.group.add(flower);
      }
    } else if (atmosphereId === 'event-diwali') {
      // Mandala ring of terracotta diya lamps around the plinth
      const clayMat = this.stdMat({ color: '#8f462d', roughness: 0.82 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        const r = 2.45;
        const dx = Math.cos(a) * r;
        const dz = Math.sin(a) * r;
        const bowl = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.16, 0.1, 0.09, 12)), clayMat);
        bowl.position.set(dx, floorY + 0.045, dz);
        this.group.add(bowl);
        this.addFlame(dx, floorY + 0.14, dz, '#ffc65c', i % 2 === 0 ? 0.65 : 0, 0.85);
      }
    } else if (atmosphereId === 'event-mid-autumn') {
      this.addMoonDisc(2.8, 4.4, -10.0, 1.85, '#ffe5a3', false);
      this.addLanternStand(-2.9, floorY, -1.5, 2.9, '#e69b3e', '#ffcb6b');
    } else if (atmosphereId === 'event-tanabata') {
      const bambooMat = this.stdMat({ color: '#396945', roughness: 0.65 });
      const wishColors = ['#d96666', '#6ca6d9', '#f2cf66', '#8ec48e'];
      for (const bx of [-2.9, 3.0]) {
        const stalk = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.06, 0.08, 3.8, 10)), bambooMat);
        stalk.position.set(bx, floorY + 1.85, -2.0);
        stalk.rotation.z = bx < 0 ? -0.14 : 0.14;
        this.group.add(stalk);
        for (let k = 0; k < 3; k++) {
          const slipMat = this.stdMat({ color: wishColors[(k + (bx > 0 ? 2 : 0)) % 4], roughness: 0.7 });
          const slip = new THREE.Mesh(this.geo(new THREE.BoxGeometry(0.12, 0.34, 0.02)), slipMat);
          slip.position.set(bx + (bx < 0 ? 0.2 : -0.2), floorY + 2.2 + k * 0.45, -1.9);
          this.swayingObjects.push({ mesh: slip, phase: k + bx, amp: 0.09 });
          this.group.add(slip);
        }
      }
    } else if (atmosphereId === 'event-hanukkah') {
      // Sculpted nine-branch brass menorah
      const brassMat = this.stdMat({ color: '#d4a656', roughness: 0.32, metalness: 0.8 });
      const base = new THREE.Mesh(this.geo(new THREE.BoxGeometry(1.15, 0.1, 0.24)), brassMat);
      base.position.set(-2.5, floorY + 0.05, 0.2);
      const stem = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.05, 0.08, 0.9, 10)), brassMat);
      stem.position.set(-2.5, floorY + 0.5, 0.2);
      this.group.add(base, stem);
      for (let b = -4; b <= 4; b++) {
        const xOff = b * 0.13;
        const h = b === 0 ? 1.05 : 0.85;
        const branch = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.025, 0.025, h - 0.35, 8)), brassMat);
        branch.position.set(-2.5 + xOff, floorY + 0.55 + (h - 0.85) * 0.5, 0.2);
        this.group.add(branch);
        this.addFlame(-2.5 + xOff, floorY + h, 0.2, '#ffd06b', b === 0 ? 0.9 : 0, 0.75);
      }
    } else if (atmosphereId === 'event-eid-fitr') {
      const brassMat = this.stdMat({ color: '#e0b861', roughness: 0.28, metalness: 0.82 });
      this.addMoonDisc(3.2, 4.8, -10, 1.35, '#f2d388', true);
      const ped = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.22, 0.3, 0.16, 16)), brassMat);
      ped.position.set(-2.4, floorY + 0.08, 0.6);
      const crescent = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.32, 0.045, 10, 24, Math.PI * 1.35)), brassMat);
      crescent.position.set(-2.4, floorY + 0.56, 0.6);
      crescent.rotation.z = -0.6;
      this.group.add(ped, crescent);
      this.addLanternStand(2.7, floorY, -1.4, 2.9, '#e6b85c', '#ffe299');
    } else if (atmosphereId === 'event-nye' || atmosphereId === 'event-new-year-day') {
      // Midnight chime pillars & golden starlight beacons
      const brassMat = this.stdMat({ color: '#e0b660', roughness: 0.28, metalness: 0.85 });
      const darkStone = this.stdMat({ color: '#202436', roughness: 0.6 });
      for (const px of [-2.8, 2.8]) {
        const pillar = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.18, 0.22, 1.6, 16)), darkStone);
        pillar.position.set(px, floorY + 0.8, -1.6);
        const cap = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.18, 14, 14)), brassMat);
        cap.position.set(px, floorY + 1.66, -1.6);
        this.group.add(pillar, cap);
      }
    } else if (atmosphereId === 'month-12' || atmosphereId === 'month-01' || atmosphereId === 'month-02') {
      this.addPineTree(-3.4, floorY, -2.5, 1.15, true, false);
      this.addPineTree(3.5, floorY, -2.9, 1.25, true, false);
    } else if (atmosphereId === 'month-09' || atmosphereId === 'month-10' || atmosphereId === 'month-11') {
      const gourdMat = this.stdMat({ color: '#c46a33', roughness: 0.65 });
      const creamMat = this.stdMat({ color: '#e6dcc8', roughness: 0.7 });
      const g1 = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.28, 14, 14)), gourdMat);
      g1.scale.set(1.15, 0.82, 1.15);
      g1.position.set(-2.35, floorY + 0.22, 0.8);
      const g2 = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.2, 14, 14)), creamMat);
      g2.scale.set(1.1, 0.85, 1.1);
      g2.position.set(-2.78, floorY + 0.16, 0.45);
      this.group.add(g1, g2);
    } else if (atmosphereId === 'month-03' || atmosphereId === 'month-04' || atmosphereId === 'month-05') {
      this.addSakuraTree(-3.6, floorY, -2.4, 1.1);
    }

    return {
      group: this.group,
      update: (elapsedSec: number) => {
        for (const f of this.animatedFlames) {
          const flicker = 1 + Math.sin(elapsedSec * 9.5 + f.phase) * 0.12 + Math.cos(elapsedSec * 15 + f.phase) * 0.08;
          f.mesh.scale.set(1, flicker, 1);
          f.mesh.position.y = f.baseY + (flicker - 1) * 0.04;
          if (f.light) f.light.intensity = 0.85 * flicker;
        }
        for (const s of this.swayingObjects) {
          s.mesh.rotation.z = Math.sin(elapsedSec * 1.4 + s.phase) * s.amp;
        }
      },
      dispose: () => {
        for (const g of this.geometries) g.dispose();
        for (const m of this.materials) m.dispose();
      },
    };
  }
}

export function buildSeasonalDiorama(atmosphereId: string, floorY: number): SeasonalDiorama {
  const builder = new DioramaBuilder();
  return builder.buildForAtmosphere(atmosphereId, floorY);
}
