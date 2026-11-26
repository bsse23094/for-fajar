/**
 * flower.js - Procedural 3D Blooming Sunflower for Fajar
 * Features: Fibonacci phyllotaxis seed disk, ridged ray petals with vertex gradients,
 * involucral bracts, heliotropism (sun-tracking), sun halo, and 3D particle effects.
 */

class FlowerScene {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    if (!this.container) return;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.flowerGroup = null;
    this.headGroup = null;
    this.petals = [];
    this.fallingPetals = [];
    this.fallingPetalMat = null;
    this.particles = null;
    this.rainParticles = null;
    this.burstParticles = [];
    this.sunHalo = null;
    this.isRaining = false;
    this.rainTimeout = null;
    this.sunburstBoost = 0;

    this.bloomProgress = 1.0; // 0 = sleeping bud, 1 = radiant full bloom
    this.targetBloom = 1.0;

    // Sunflower aesthetic presets
    this.palettes = {
      sunlit: {
        name: "Golden Sunlit",
        petal: 0xffc300,
        petalInner: 0xffd60a,
        petalOuter: 0xffaa00,
        emissive: 0x3b2300,
        diskCore: 0x26140c,
        diskMid: 0xd97706,
        diskOuter: 0x3d1e10,
        stem: 0x3a6b35,
        lightColor: 0xffe599,
        haloColor: 0xffc300,
        accentHex: "#ffc300",
        bgGradient: ["#191206", "#291d09", "#0b0803"]
      },
      amber: {
        name: "Autumn Amber",
        petal: 0xf77f00,
        petalInner: 0xfcbf49,
        petalOuter: 0xd62828,
        emissive: 0x3d0d00,
        diskCore: 0x220c08,
        diskMid: 0xe85d04,
        diskOuter: 0x3a140c,
        stem: 0x386641,
        lightColor: 0xffba7a,
        haloColor: 0xf77f00,
        accentHex: "#f77f00",
        bgGradient: ["#1c0c06", "#2e140a", "#0d0502"]
      },
      blush: {
        name: "Strawberry Blush",
        petal: 0xff8fab,
        petalInner: 0xffb3c6,
        petalOuter: 0xfb6f92,
        emissive: 0x380818,
        diskCore: 0x3b1c26,
        diskMid: 0xf4a261,
        diskOuter: 0x4a202c,
        stem: 0x3c6e57,
        lightColor: 0xffccd5,
        haloColor: 0xff8fab,
        accentHex: "#ff8fab",
        bgGradient: ["#1a0912", "#2b1020", "#0d0409"]
      },
      moonlit: {
        name: "Moonlit Mirage",
        petal: 0x4cc9f0,
        petalInner: 0x90e0ef,
        petalOuter: 0x4361ee,
        emissive: 0x051838,
        diskCore: 0x10132e,
        diskMid: 0xb5179e,
        diskOuter: 0x1a153a,
        stem: 0x1e4d5c,
        lightColor: 0xade8f4,
        haloColor: 0x4cc9f0,
        accentHex: "#4cc9f0",
        bgGradient: ["#040c1a", "#091830", "#02050c"]
      },
      cream: {
        name: "Vanilla Cream",
        petal: 0xfff3d6,
        petalInner: 0xfffcf2,
        petalOuter: 0xf6d594,
        emissive: 0x261d0e,
        diskCore: 0x332014,
        diskMid: 0xe9c46a,
        diskOuter: 0x472d1b,
        stem: 0x4a6b53,
        lightColor: 0xfff8e7,
        haloColor: 0xffe5a3,
        accentHex: "#ffe5a3",
        bgGradient: ["#16130d", "#241f15", "#0b0906"]
      }
    };

    this.currentPaletteKey = "sunlit";
    this.currentPalette = this.palettes.sunlit;

    this.clock = new THREE.Clock();
    this.mouse = new THREE.Vector2();
    this.targetMouse = new THREE.Vector2();
    this.raycaster = new THREE.Raycaster();
    this.isPlucking = false;
    this.petalTexture = null;

    this.init();
  }

  init() {
    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 500;

    // 1. Scene
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x140e05, 0.03);

    // 2. Camera (framed to admire the sunflower face and stem)
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    this.camera.position.set(0.3, 0.9, 6.2);

    // 3. Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // 4. OrbitControls centered on the sunflower head
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.35, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = 2.8;
    this.controls.maxDistance = 9.5;
    this.controls.maxPolarAngle = Math.PI / 2 + 0.35;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.45;

    // 5. Procedural textures
    this.petalTexture = this.createPetalStriationTexture();

    // 6. Lighting
    this.setupLights();

    // 7. Build the 3D Sunflower
    this.buildSunflower();

    // 8. Atmospheric particles, sun halo, drifting petals
    this.setupAtmosphere();

    // 9. Event listeners
    window.addEventListener("resize", () => this.onWindowResize());
    this.renderer.domElement.addEventListener("pointerdown", (e) => this.onPointerDown(e));
    window.addEventListener("pointermove", (e) => this.onPointerMove(e));

    // 10. Start loop
    this.animate();
  }

  /**
   * Generates delicate longitudinal botanical striations for sunflower petals
   */
  createPetalStriationTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 256, 512);

    // Subtle longitudinal veins
    for (let i = 0; i < 42; i++) {
      const x = (i / 42) * 256 + (Math.random() - 0.5) * 4;
      const alpha = 0.035 + Math.random() * 0.045;
      ctx.strokeStyle = `rgba(180, 120, 40, ${alpha})`;
      ctx.lineWidth = 1 + Math.random() * 1.5;
      ctx.beginPath();
      ctx.moveTo(128 + (x - 128) * 0.35, 512);
      ctx.quadraticCurveTo(x, 256, 128 + (x - 128) * 0.25, 0);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  setupLights() {
    this.ambientLight = new THREE.AmbientLight(0xfff5e4, 0.7);
    this.scene.add(this.ambientLight);

    // Warm Golden Sunlight Key Light
    this.keyLight = new THREE.DirectionalLight(0xfff1d0, 1.65);
    this.keyLight.position.set(4, 6, 5);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.bias = -0.001;
    this.scene.add(this.keyLight);

    // Soft sky bounce fill light
    this.fillLight = new THREE.DirectionalLight(0xffd6a5, 0.75);
    this.fillLight.position.set(-5, 1, 2);
    this.scene.add(this.fillLight);

    // Rim light for glowing petal edges
    this.rimLight = new THREE.DirectionalLight(this.currentPalette.lightColor, 1.35);
    this.rimLight.position.set(0, 4, -5);
    this.scene.add(this.rimLight);

    // Warm Core Glow illuminating the seed center & inner petals
    this.coreLight = new THREE.PointLight(this.currentPalette.petal, 2.0, 4.8);
    this.coreLight.position.set(0, 0.55, 1.2);
    this.scene.add(this.coreLight);
  }

  /**
   * Creates an elongated, ridged lance-shaped sunflower ray petal with base-to-tip vertex shading
   */
  createSunflowerPetalGeometry(width, length, arch, cupDepth, segmentsU = 18, segmentsV = 26) {
    const geometry = new THREE.BufferGeometry();
    const positions = [];
    const colors = [];
    const uvs = [];
    const indices = [];

    for (let j = 0; j <= segmentsV; j++) {
      const v = j / segmentsV; // 0 (base at disk) -> 1 (pointed tip)

      // Sunflower petal silhouette: slender base, widest around v=0.35, crisp pointed tip
      const widthProfile = Math.max(0.02, Math.sin(Math.PI * Math.pow(v, 0.58))) * (0.85 + 0.15 * (1 - v));
      const baseTaper = v < 0.12 ? (0.35 + (v / 0.12) * 0.65) : 1.0;

      // Vertex brightness/warmth gradient (deeper amber-orange near base -> radiant sunlit tip)
      const baseFactor = Math.min(1.0, v / 0.32);
      const rCol = 0.92 + 0.08 * baseFactor;
      const gCol = 0.62 + 0.38 * baseFactor;
      const bCol = 0.55 + 0.45 * baseFactor;

      for (let i = 0; i <= segmentsU; i++) {
        const u = (i / segmentsU) - 0.5; // -0.5 to 0.5

        const x = u * width * widthProfile * baseTaper;
        const y = v * length;

        // Characteristic longitudinal central crease + soft outer cupping
        const crease = Math.cos(u * Math.PI * 2.2) * 0.032 * Math.sin(Math.PI * v);
        const cup = -cupDepth * (0.25 - u * u) * Math.sin(Math.PI * v);
        // Gentle outward sweep & graceful tip arch
        const sweep = -arch * Math.pow(v, 1.85);
        // Subtle organic edge ripple
        const ripple = Math.sin(v * 9.0 + u * 5.0) * 0.012 * Math.sin(Math.PI * v);

        const z = crease + cup + sweep + ripple;

        positions.push(x, y, z);
        colors.push(rCol, gCol, bCol);
        uvs.push(i / segmentsU, v);
      }
    }

    const rowSize = segmentsU + 1;
    for (let j = 0; j < segmentsV; j++) {
      for (let i = 0; i < segmentsU; i++) {
        const a = j * rowSize + i;
        const b = a + 1;
        const c = a + rowSize;
        const d = c + 1;

        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    return geometry;
  }

  /**
   * Creates a broad heart-shaped / ovate sunflower leaf
   */
  createLeafGeometry(width, length, segmentsU = 18, segmentsV = 22) {
    const geometry = new THREE.BufferGeometry();
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let j = 0; j <= segmentsV; j++) {
      const v = j / segmentsV;
      // Heart-like broad lower lobe tapering to pointed leaf tip
      const heartProfile = Math.sin(Math.PI * Math.pow(v, 0.48)) * (1.15 - 0.35 * v);
      const serration = 1.0 + 0.045 * Math.sin(v * Math.PI * 14.0) * Math.sin(Math.PI * v);

      for (let i = 0; i <= segmentsU; i++) {
        const u = (i / segmentsU) - 0.5;
        const x = u * width * heartProfile * serration;
        const y = v * length;

        // V-fold along midrib + gentle droop
        const midrib = Math.abs(u) * 0.22 * Math.sin(Math.PI * v);
        const droop = -0.45 * Math.pow(v, 1.9);
        const z = midrib + droop;

        positions.push(x, y, z);
        uvs.push(i / segmentsU, v);
      }
    }

    const rowSize = segmentsU + 1;
    for (let j = 0; j < segmentsV; j++) {
      for (let i = 0; i < segmentsU; i++) {
        const a = j * rowSize + i;
        const b = a + 1;
        const c = a + rowSize;
        const d = c + 1;

        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  buildSunflower() {
    this.flowerGroup = new THREE.Group();
    this.scene.add(this.flowerGroup);

    // Head Group: faces +Z (toward the viewer/sun), mounted atop stem
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.65, 0.05);
    this.headGroup.rotation.x = -0.18; // Proud slight upward tilt
    this.flowerGroup.add(this.headGroup);

    // 1. Ray Petal Materials (3 subtle botanical depth layers)
    const createMat = (colorHex, emissiveIntensity) => new THREE.MeshPhysicalMaterial({
      color: colorHex,
      map: this.petalTexture,
      vertexColors: true,
      emissive: this.currentPalette.emissive,
      emissiveIntensity: emissiveIntensity,
      roughness: 0.42,
      metalness: 0.03,
      clearcoat: 0.18,
      clearcoatRoughness: 0.35,
      side: THREE.DoubleSide,
      shadowSide: THREE.DoubleSide
    });

    this.innerPetalMaterial = createMat(this.currentPalette.petalInner, 0.3);
    this.petalMaterial = createMat(this.currentPalette.petal, 0.24);
    this.outerPetalMaterial = createMat(this.currentPalette.petalOuter, 0.2);

    // 2. Dense Sunflower Ray Rings radiating around the seed disk
    const layers = [
      { count: 22, width: 0.38, length: 1.25, arch: 0.14, cup: 0.14, budAngle: 1.18, bloomAngle: 0.12, radius: 0.86, zOffset: 0.03, mat: this.innerPetalMaterial },
      { count: 26, width: 0.44, length: 1.55, arch: 0.22, cup: 0.16, budAngle: 1.08, bloomAngle: -0.06, radius: 0.91, zOffset: -0.02, mat: this.petalMaterial },
      { count: 28, width: 0.48, length: 1.72, arch: 0.32, cup: 0.18, budAngle: 0.96, bloomAngle: -0.22, radius: 0.95, zOffset: -0.07, mat: this.outerPetalMaterial }
    ];

    this.petals = [];

    layers.forEach((layer, layerIdx) => {
      const geom = this.createSunflowerPetalGeometry(layer.width, layer.length, layer.arch, layer.cup);

      for (let i = 0; i < layer.count; i++) {
        // Pivot around Z center of the flower head
        const pivot = new THREE.Group();
        pivot.position.z = layer.zOffset;

        const baseAngle = (i / layer.count) * Math.PI * 2;
        const offsetAngle = layerIdx * 0.13 + (Math.random() - 0.5) * 0.05;
        pivot.rotation.z = baseAngle + offsetAngle;

        // Hinge group sitting right on the rim of the seed disk
        const tiltGroup = new THREE.Group();
        tiltGroup.position.y = layer.radius;

        const mesh = new THREE.Mesh(geom, layer.mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        // Organic variation in scale and gentle twist
        const scaleVar = 0.92 + Math.random() * 0.16;
        mesh.scale.set(scaleVar, 0.94 + Math.random() * 0.14, 1);
        mesh.rotation.y = (Math.random() - 0.5) * 0.14;
        mesh.rotation.z = (Math.random() - 0.5) * 0.06;

        tiltGroup.add(mesh);
        pivot.add(tiltGroup);
        this.headGroup.add(pivot);

        this.petals.push({
          pivot: pivot,
          tiltGroup: tiltGroup,
          mesh: mesh,
          layerIdx: layerIdx,
          budAngle: layer.budAngle + (Math.random() - 0.5) * 0.08,
          bloomAngle: layer.bloomAngle + (Math.random() - 0.5) * 0.12,
          phase: Math.random() * Math.PI * 2,
          isPlucked: false
        });
      }
    });

    // 3. Fibonacci Seed Disk (Capitulum) + Golden Pollen Ring
    this.buildFibonacciDisk();

    // 4. Green Receptacle Cup & Involucral Bracts (Phyllaries)
    this.buildCalyxAndBracts();

    // 5. Sturdy Stem & Broad Sunflower Leaves
    this.buildStem();
    this.buildLeaves();

    this.flowerGroup.position.y = -0.3;
  }

  /**
   * Vogel's Fibonacci spiral model for 480 individual 3D sunflower seeds & florets
   */
  buildFibonacciDisk() {
    const diskGroup = new THREE.Group();
    this.headGroup.add(diskGroup);

    // Backing cushion dome
    const baseDomeGeom = new THREE.SphereGeometry(0.95, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.5);
    baseDomeGeom.rotateX(Math.PI / 2);
    this.diskBaseMat = new THREE.MeshStandardMaterial({
      color: this.currentPalette.diskCore,
      roughness: 0.9,
      metalness: 0.05
    });
    const baseDome = new THREE.Mesh(baseDomeGeom, this.diskBaseMat);
    baseDome.scale.set(1, 1, 0.24);
    diskGroup.add(baseDome);

    // Instanced 3D florets / seeds
    const floretCount = 480;
    const floretGeom = new THREE.ConeGeometry(0.044, 0.11, 6);
    floretGeom.rotateX(Math.PI / 2); // Point forward along +Z

    this.floretMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      metalness: 0.08
    });

    this.floretMesh = new THREE.InstancedMesh(floretGeom, this.floretMat, floretCount);
    this.floretMesh.castShadow = true;
    this.floretMesh.receiveShadow = true;

    const goldenAngle = Math.PI * (3 - Math.sqrt(5)); // ~137.50776°
    const maxRadius = 0.91;
    const dummy = new THREE.Object3D();
    this.floretNormalizedRadii = [];

    for (let i = 0; i < floretCount; i++) {
      const t = (i + 0.5) / floretCount;
      const r = maxRadius * Math.sqrt(t);
      const theta = i * goldenAngle;

      const x = r * Math.cos(theta);
      const y = r * Math.sin(theta);
      // Gentle convex dome curvature
      const z = 0.23 * (1 - Math.pow(r / maxRadius, 2.0)) + 0.015;

      dummy.position.set(x, y, z);
      // Tilt outward slightly along dome normal
      dummy.lookAt(x * 1.45, y * 1.45, z + 1.0);

      // Center seeds are finer & tighter; pollen ring florets slightly taller
      const isPollenRing = t > 0.38 && t < 0.76;
      const scaleXY = 0.72 + 0.35 * Math.sqrt(t);
      const scaleZ = isPollenRing ? 1.35 : 0.9;
      dummy.scale.set(scaleXY, scaleXY, scaleZ);
      dummy.updateMatrix();

      this.floretMesh.setMatrixAt(i, dummy.matrix);
      this.floretNormalizedRadii.push(t);
    }

    this.updateDiskColors(this.currentPalette);
    diskGroup.add(this.floretMesh);
  }

  updateDiskColors(palette) {
    if (!this.floretMesh) return;
    const cCore = new THREE.Color(palette.diskCore);
    const cMid = new THREE.Color(palette.diskMid);
    const cOuter = new THREE.Color(palette.diskOuter);
    const tempColor = new THREE.Color();

    for (let i = 0; i < this.floretNormalizedRadii.length; i++) {
      const t = this.floretNormalizedRadii[i];
      if (t < 0.36) {
        tempColor.copy(cCore).lerp(cMid, Math.pow(t / 0.36, 2.5) * 0.45);
      } else if (t < 0.78) {
        // Golden pollen-dusted ring!
        const ringWave = Math.sin(((t - 0.36) / 0.42) * Math.PI);
        tempColor.copy(cOuter).lerp(cMid, 0.45 + 0.55 * ringWave);
      } else {
        tempColor.copy(cMid).lerp(cOuter, (t - 0.78) / 0.22);
      }
      this.floretMesh.setColorAt(i, tempColor);
    }
    this.floretMesh.instanceColor.needsUpdate = true;
  }

  buildCalyxAndBracts() {
    this.calyxMat = new THREE.MeshStandardMaterial({
      color: this.currentPalette.stem,
      roughness: 0.65,
      metalness: 0.04,
      side: THREE.DoubleSide
    });

    // Green receptacle cup behind the flower head (-Z)
    const cupGeom = new THREE.SphereGeometry(0.97, 28, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
    cupGeom.rotateX(Math.PI / 2);
    const cup = new THREE.Mesh(cupGeom, this.calyxMat);
    cup.scale.set(1, 1, 0.42);
    cup.position.z = -0.04;
    this.headGroup.add(cup);

    // Overlapping rings of green involucral bracts (phyllaries) behind yellow petals
    const bractGeom = this.createSunflowerPetalGeometry(0.42, 0.92, 0.24, 0.14, 10, 12);
    const bractRings = [
      { count: 16, radius: 0.88, z: -0.13, tilt: -0.45 },
      { count: 14, radius: 0.76, z: -0.22, tilt: -0.78 }
    ];

    bractRings.forEach((ring, idx) => {
      for (let i = 0; i < ring.count; i++) {
        const pivot = new THREE.Group();
        pivot.position.z = ring.z;
        pivot.rotation.z = (i / ring.count) * Math.PI * 2 + idx * 0.22;

        const tiltGroup = new THREE.Group();
        tiltGroup.position.y = ring.radius;
        tiltGroup.rotation.x = ring.tilt;

        const bract = new THREE.Mesh(bractGeom, this.calyxMat);
        tiltGroup.add(bract);
        pivot.add(tiltGroup);
        this.headGroup.add(pivot);
      }
    });
  }

  buildStem() {
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.58, -0.22), // Connects smoothly to back of head cup
      new THREE.Vector3(0.05, -0.3, -0.15),
      new THREE.Vector3(-0.07, -1.3, -0.05),
      new THREE.Vector3(0.04, -2.5, 0.04),
      new THREE.Vector3(0, -3.9, 0)
    ]);

    const stemGeom = new THREE.TubeGeometry(stemCurve, 64, 0.125, 14, false);
    this.stemMaterial = new THREE.MeshStandardMaterial({
      color: this.currentPalette.stem,
      roughness: 0.62,
      metalness: 0.05
    });

    this.stemMesh = new THREE.Mesh(stemGeom, this.stemMaterial);
    this.stemMesh.castShadow = true;
    this.stemMesh.receiveShadow = true;
    this.flowerGroup.add(this.stemMesh);
  }

  buildLeaves() {
    const leafGeom = this.createLeafGeometry(1.45, 2.15);
    this.leafMaterial = new THREE.MeshStandardMaterial({
      color: this.currentPalette.stem,
      roughness: 0.58,
      metalness: 0.04,
      side: THREE.DoubleSide
    });

    const leafSpecs = [
      { pos: [-0.03, -0.75, -0.1], rotY: -1.15, rotX: 1.05, rotZ: -0.2, scale: 0.88 },
      { pos: [0.02, -1.65, -0.02], rotY: 1.35, rotX: 1.15, rotZ: 0.15, scale: 1.12 },
      { pos: [-0.02, -2.55, 0.03], rotY: -2.2, rotX: 1.25, rotZ: -0.15, scale: 1.22 }
    ];

    leafSpecs.forEach(spec => {
      const pivot = new THREE.Group();
      pivot.position.set(...spec.pos);
      pivot.rotation.set(spec.rotX, spec.rotY, spec.rotZ);

      const leaf = new THREE.Mesh(leafGeom, this.leafMaterial);
      leaf.scale.setScalar(spec.scale);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      pivot.add(leaf);
      this.flowerGroup.add(pivot);
    });
  }

  setupAtmosphere() {
    // 1. Soft Volumetric Sun Halo Sprite behind the Sunflower
    const haloCanvas = document.createElement("canvas");
    haloCanvas.width = 256;
    haloCanvas.height = 256;
    const hCtx = haloCanvas.getContext("2d");
    const hGrad = hCtx.createRadialGradient(128, 128, 12, 128, 128, 128);
    hGrad.addColorStop(0, "rgba(255, 240, 180, 0.85)");
    hGrad.addColorStop(0.35, "rgba(255, 195, 40, 0.32)");
    hGrad.addColorStop(0.7, "rgba(255, 160, 20, 0.08)");
    hGrad.addColorStop(1, "rgba(255, 160, 20, 0)");
    hCtx.fillStyle = hGrad;
    hCtx.fillRect(0, 0, 256, 256);

    const haloTex = new THREE.CanvasTexture(haloCanvas);
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: this.currentPalette.haloColor,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.sunHalo = new THREE.Sprite(haloMat);
    this.sunHalo.position.set(0, 0.45, -1.2);
    this.sunHalo.scale.set(6.8, 6.8, 1);
    this.scene.add(this.sunHalo);

    // 2. Floating Golden Sun Motes / Pollen Dust
    const particleCount = 160;
    const pGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    this.particleData = [];

    for (let i = 0; i < particleCount; i++) {
      const radius = 1.2 + Math.random() * 4.0;
      const angle = Math.random() * Math.PI * 2;
      const y = -2.8 + Math.random() * 6.0;

      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius;

      this.particleData.push({
        radius: radius,
        angle: angle,
        speed: 0.1 + Math.random() * 0.28,
        yBase: y,
        bobSpeed: 0.5 + Math.random() * 1.4,
        bobAmp: 0.15 + Math.random() * 0.3
      });
    }

    pGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    const pCanvas = document.createElement("canvas");
    pCanvas.width = 64;
    pCanvas.height = 64;
    const ctx = pCanvas.getContext("2d");
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.3, "rgba(255, 220, 110, 0.85)");
    grad.addColorStop(0.7, "rgba(255, 175, 60, 0.25)");
    grad.addColorStop(1, "rgba(255, 175, 60, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const pTexture = new THREE.CanvasTexture(pCanvas);

    const pMaterial = new THREE.PointsMaterial({
      size: 0.16,
      map: pTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.88
    });

    this.particles = new THREE.Points(pGeometry, pMaterial);
    this.scene.add(this.particles);
    this.sparkleTexture = pTexture;

    // 3. Drifting Background Sunflower Petals
    const petalGeom = this.createSunflowerPetalGeometry(0.22, 0.58, 0.08, 0.06, 8, 10);
    this.fallingPetalMat = new THREE.MeshStandardMaterial({
      color: this.currentPalette.petal,
      vertexColors: true,
      roughness: 0.45,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72
    });

    this.fallingPetals = [];
    const driftCount = 24;

    for (let i = 0; i < driftCount; i++) {
      const mesh = new THREE.Mesh(petalGeom, this.fallingPetalMat);
      const x = (Math.random() - 0.5) * 9.0;
      const y = -3.5 + Math.random() * 8.5;
      const z = -2.5 + Math.random() * 6.0;

      mesh.position.set(x, y, z);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);

      this.scene.add(mesh);
      this.fallingPetals.push({
        mesh: mesh,
        speedY: 0.007 + Math.random() * 0.012,
        rotSpeedX: 0.008 + Math.random() * 0.018,
        rotSpeedY: 0.008 + Math.random() * 0.015,
        rotSpeedZ: 0.008 + Math.random() * 0.015,
        swaySpeed: 0.8 + Math.random() * 1.2,
        swayAmp: 0.006 + Math.random() * 0.008,
        initialX: x
      });
    }

    // 4. Watering droplets
    this.setupRainEffect();
  }

  setupRainEffect() {
    const rainCount = 200;
    const rainGeom = new THREE.BufferGeometry();
    const rainPos = new Float32Array(rainCount * 3);

    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 3.0;
      rainPos[i * 3 + 1] = 2.0 + Math.random() * 5.0;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 3.0;
    }

    rainGeom.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));

    const rainMat = new THREE.PointsMaterial({
      color: 0x90e0ef,
      size: 0.085,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending
    });

    this.rainParticles = new THREE.Points(rainGeom, rainMat);
    this.scene.add(this.rainParticles);
  }

  /**
   * Emits a 3D burst of golden sparkles at a world position
   */
  spawn3DSparkleBurst(originPos, count = 32) {
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocities = [];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = originPos.x;
      positions[i * 3 + 1] = originPos.y;
      positions[i * 3 + 2] = originPos.z;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 0.03 + Math.random() * 0.065;

      velocities.push(new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.sin(phi) * Math.sin(theta) * speed + 0.015,
        Math.cos(phi) * speed
      ));
    }

    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.22,
      map: this.sparkleTexture,
      color: this.currentPalette.petalInner,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const points = new THREE.Points(geom, mat);
    this.scene.add(points);
    this.burstParticles.push({ points, velocities, life: 1.0 });
  }

  /**
   * Radiant Sunburst Effect: golden pulse wave across the sunflower + halo flare
   */
  triggerSunburst() {
    this.setBloomProgress(1.0, 1.0);
    this.spawn3DSparkleBurst(new THREE.Vector3(0, 0.45, 0.35), 48);

    if (window.gsap) {
      gsap.to(this, {
        sunburstBoost: 1.0,
        duration: 0.45,
        ease: "power2.out",
        onComplete: () => {
          gsap.to(this, {
            sunburstBoost: 0,
            duration: 1.8,
            ease: "power2.inOut"
          });
        }
      });

      gsap.to(this.coreLight, {
        intensity: 5.2,
        duration: 0.45,
        yoyo: true,
        repeat: 1,
        ease: "sine.inOut"
      });

      if (this.sunHalo) {
        gsap.to(this.sunHalo.scale, {
          x: 9.5,
          y: 9.5,
          duration: 0.55,
          yoyo: true,
          repeat: 1,
          ease: "power2.out"
        });
        gsap.to(this.sunHalo.material, {
          opacity: 0.9,
          duration: 0.5,
          yoyo: true,
          repeat: 1
        });
      }
    }
  }

  triggerWatering() {
    if (this.isRaining) return;
    this.isRaining = true;

    this.rainParticles.material.opacity = 0.92;

    const pos = this.rainParticles.geometry.attributes.position.array;
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = (Math.random() - 0.5) * 2.4;
      pos[i + 1] = 2.2 + Math.random() * 4.2;
      pos[i + 2] = (Math.random() - 0.5) * 2.4;
    }
    this.rainParticles.geometry.attributes.position.needsUpdate = true;

    this.setBloomProgress(1.0, 1.3);

    if (window.gsap) {
      gsap.to(this.coreLight, {
        intensity: 4.2,
        duration: 0.6,
        yoyo: true,
        repeat: 3,
        ease: "power2.inOut"
      });

      gsap.to(this.flowerGroup.position, {
        y: -0.14,
        duration: 0.35,
        yoyo: true,
        repeat: 1,
        ease: "sine.out"
      });
    }

    clearTimeout(this.rainTimeout);
    this.rainTimeout = setTimeout(() => {
      if (window.gsap) {
        gsap.to(this.rainParticles.material, {
          opacity: 0,
          duration: 0.8,
          onComplete: () => {
            this.isRaining = false;
          }
        });
      } else {
        this.rainParticles.material.opacity = 0;
        this.isRaining = false;
      }
    }, 2200);
  }

  setBloomProgress(targetValue, duration = 1.2) {
    this.targetBloom = Math.max(0, Math.min(1, targetValue));

    if (window.gsap) {
      gsap.to(this, {
        bloomProgress: this.targetBloom,
        duration: duration,
        ease: "power2.out"
      });
    } else {
      this.bloomProgress = this.targetBloom;
    }
  }

  setPalette(paletteKey) {
    if (!this.palettes[paletteKey]) return;
    this.currentPaletteKey = paletteKey;
    const p = this.palettes[paletteKey];
    this.currentPalette = p;

    this.updateDiskColors(p);

    if (window.gsap) {
      const targetPetalColor = new THREE.Color(p.petal);
      const targetInnerColor = new THREE.Color(p.petalInner);
      const targetOuterColor = new THREE.Color(p.petalOuter);
      const targetEmissive = new THREE.Color(p.emissive);
      const targetDiskCore = new THREE.Color(p.diskCore);
      const targetStem = new THREE.Color(p.stem);
      const targetRim = new THREE.Color(p.lightColor);
      const targetHalo = new THREE.Color(p.haloColor);

      gsap.to(this.innerPetalMaterial.color, { r: targetInnerColor.r, g: targetInnerColor.g, b: targetInnerColor.b, duration: 0.9 });
      gsap.to(this.petalMaterial.color, { r: targetPetalColor.r, g: targetPetalColor.g, b: targetPetalColor.b, duration: 0.9 });
      gsap.to(this.outerPetalMaterial.color, { r: targetOuterColor.r, g: targetOuterColor.g, b: targetOuterColor.b, duration: 0.9 });
      gsap.to(this.innerPetalMaterial.emissive, { r: targetEmissive.r, g: targetEmissive.g, b: targetEmissive.b, duration: 0.9 });
      gsap.to(this.petalMaterial.emissive, { r: targetEmissive.r, g: targetEmissive.g, b: targetEmissive.b, duration: 0.9 });
      gsap.to(this.outerPetalMaterial.emissive, { r: targetEmissive.r, g: targetEmissive.g, b: targetEmissive.b, duration: 0.9 });
      gsap.to(this.diskBaseMat.color, { r: targetDiskCore.r, g: targetDiskCore.g, b: targetDiskCore.b, duration: 0.9 });
      gsap.to(this.coreLight.color, { r: targetPetalColor.r, g: targetPetalColor.g, b: targetPetalColor.b, duration: 0.9 });
      gsap.to(this.rimLight.color, { r: targetRim.r, g: targetRim.g, b: targetRim.b, duration: 0.9 });
      gsap.to(this.stemMaterial.color, { r: targetStem.r, g: targetStem.g, b: targetStem.b, duration: 0.9 });
      gsap.to(this.leafMaterial.color, { r: targetStem.r, g: targetStem.g, b: targetStem.b, duration: 0.9 });
      if (this.calyxMat) gsap.to(this.calyxMat.color, { r: targetStem.r, g: targetStem.g, b: targetStem.b, duration: 0.9 });
      if (this.fallingPetalMat) gsap.to(this.fallingPetalMat.color, { r: targetPetalColor.r, g: targetPetalColor.g, b: targetPetalColor.b, duration: 0.9 });
      if (this.sunHalo) gsap.to(this.sunHalo.material.color, { r: targetHalo.r, g: targetHalo.g, b: targetHalo.b, duration: 0.9 });
    } else {
      this.innerPetalMaterial.color.set(p.petalInner);
      this.petalMaterial.color.set(p.petal);
      this.outerPetalMaterial.color.set(p.petalOuter);
      this.diskBaseMat.color.set(p.diskCore);
      this.coreLight.color.set(p.petal);
      this.rimLight.color.set(p.lightColor);
      this.stemMaterial.color.set(p.stem);
      this.leafMaterial.color.set(p.stem);
      if (this.calyxMat) this.calyxMat.color.set(p.stem);
      if (this.fallingPetalMat) this.fallingPetalMat.color.set(p.petal);
      if (this.sunHalo) this.sunHalo.material.color.set(p.haloColor);
    }
  }

  pluckPetal(onCompleteCallback) {
    if (this.isPlucking) return;
    this.isPlucking = true;

    const candidates = this.petals.filter(p => p.layerIdx >= 1 && !p.isPlucked);
    if (candidates.length === 0) {
      this.petals.forEach(p => { p.isPlucked = false; p.tiltGroup.visible = true; });
    }

    const available = this.petals.filter(p => p.layerIdx >= 1 && !p.isPlucked);
    const chosen = available[Math.floor(Math.random() * available.length)];
    if (!chosen) {
      this.isPlucking = false;
      return;
    }

    chosen.isPlucked = true;

    const geom = chosen.mesh.geometry.clone();
    const mat = chosen.mesh.material.clone();
    const detached = new THREE.Mesh(geom, mat);

    chosen.mesh.updateWorldMatrix(true, false);
    detached.applyMatrix4(chosen.mesh.matrixWorld);
    this.scene.add(detached);

    chosen.tiltGroup.visible = false;

    if (window.gsap) {
      const tl = gsap.timeline({
        onComplete: () => {
          this.spawn3DSparkleBurst(detached.position.clone(), 28);
          this.scene.remove(detached);
          geom.dispose();
          mat.dispose();
          this.isPlucking = false;
          setTimeout(() => {
            chosen.isPlucked = false;
            chosen.tiltGroup.visible = true;
          }, 7000);

          if (onCompleteCallback) onCompleteCallback();
        }
      });

      tl.to(detached.position, {
        x: detached.position.x * 1.25 + (Math.random() - 0.5) * 0.7,
        y: this.camera.position.y - 0.45,
        z: this.camera.position.z - 2.0,
        duration: 1.55,
        ease: "power2.inOut"
      });

      tl.to(detached.rotation, {
        x: detached.rotation.x + Math.PI * 2.2,
        y: detached.rotation.y + Math.PI * 1.4,
        z: detached.rotation.z + Math.PI,
        duration: 1.55,
        ease: "sine.inOut"
      }, "<");

      tl.to(detached.scale, {
        x: 0.08,
        y: 0.08,
        z: 0.08,
        duration: 0.35,
        ease: "power2.in"
      }, "-=0.3");
    } else {
      this.scene.remove(detached);
      this.isPlucking = false;
      if (onCompleteCallback) onCompleteCallback();
    }
  }

  onPointerMove(event) {
    const x = (event.clientX / window.innerWidth) * 2 - 1;
    const y = -(event.clientY / window.innerHeight) * 2 + 1;
    this.targetMouse.set(x, y);
  }

  onPointerDown(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    const meshes = this.petals.map(p => p.mesh);
    if (this.floretMesh) meshes.push(this.floretMesh);
    const intersects = this.raycaster.intersectObjects(meshes);

    if (intersects.length > 0) {
      this.spawn3DSparkleBurst(intersects[0].point.clone(), 24);
      window.dispatchEvent(new CustomEvent("flower-clicked", {
        detail: { x: event.clientX, y: event.clientY }
      }));
    }
  }

  onWindowResize() {
    if (!this.container || !this.renderer) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const delta = this.clock.getDelta();
    const elapsedTime = this.clock.getElapsedTime();

    // 1. Staggered Sunflower Bloom & Sunburst Ripple
    this.petals.forEach(petal => {
      if (petal.isPlucked) return;

      const layerOffset = petal.layerIdx * 0.14;
      const normalizedBloom = Math.min(1.0, Math.max(0.0, (this.bloomProgress - layerOffset * 0.45) / (1.0 - layerOffset * 0.45)));
      const targetAngle = THREE.MathUtils.lerp(petal.budAngle, petal.bloomAngle, normalizedBloom);

      const wind = Math.sin(elapsedTime * 1.7 + petal.phase) * 0.025;
      const sunburstWave = this.sunburstBoost * Math.sin(elapsedTime * 9.0 + petal.pivot.rotation.z * 3.0) * 0.08;

      petal.tiltGroup.rotation.x = targetAngle + wind + sunburstWave;
    });

    // 2. Heliotropism: Sunflower head gracefully tracks light / cursor!
    if (this.headGroup) {
      const targetHeadY = this.targetMouse.x * 0.28 + Math.sin(elapsedTime * 0.5) * 0.04;
      const targetHeadX = -0.18 - this.targetMouse.y * 0.18 + Math.cos(elapsedTime * 0.6) * 0.025;
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, targetHeadY, 0.04);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, targetHeadX, 0.04);
    }

    // Gentle sway of whole flower stem
    if (this.flowerGroup) {
      const swayZ = Math.sin(elapsedTime * 0.85) * 0.022 + (this.targetMouse.x * 0.045);
      const swayX = Math.cos(elapsedTime * 0.65) * 0.015 - (this.targetMouse.y * 0.03);
      this.flowerGroup.rotation.z = THREE.MathUtils.lerp(this.flowerGroup.rotation.z, swayZ, 0.04);
      this.flowerGroup.rotation.x = THREE.MathUtils.lerp(this.flowerGroup.rotation.x, swayX, 0.04);
    }

    // 3. Sun Halo breathing
    if (this.sunHalo) {
      const haloPos = new THREE.Vector3(0, 0.5, -1.1);
      this.sunHalo.position.x = THREE.MathUtils.lerp(this.sunHalo.position.x, this.targetMouse.x * 0.4, 0.04);
      this.sunHalo.position.y = THREE.MathUtils.lerp(this.sunHalo.position.y, 0.45 + this.targetMouse.y * 0.25, 0.04);
      if (this.sunburstBoost === 0) {
        const s = 6.6 + Math.sin(elapsedTime * 1.4) * 0.35;
        this.sunHalo.scale.set(s, s, 1);
      }
      void haloPos;
    }

    // 4. Orbiting golden pollen motes
    if (this.particles) {
      const pos = this.particles.geometry.attributes.position.array;
      for (let i = 0; i < this.particleData.length; i++) {
        const pd = this.particleData[i];
        pd.angle += pd.speed * delta;
        const y = pd.yBase + Math.sin(elapsedTime * pd.bobSpeed) * pd.bobAmp;

        pos[i * 3] = Math.cos(pd.angle) * pd.radius;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = Math.sin(pd.angle) * pd.radius;
      }
      this.particles.geometry.attributes.position.needsUpdate = true;
    }

    // 5. Drifting golden petals in background
    for (let i = 0; i < this.fallingPetals.length; i++) {
      const fp = this.fallingPetals[i];
      fp.mesh.position.y -= fp.speedY;
      fp.mesh.position.x = fp.initialX + Math.sin(elapsedTime * fp.swaySpeed + i) * fp.swayAmp * 16.0;

      fp.mesh.rotation.x += fp.rotSpeedX;
      fp.mesh.rotation.y += fp.rotSpeedY;
      fp.mesh.rotation.z += fp.rotSpeedZ;

      if (fp.mesh.position.y < -3.8) {
        fp.mesh.position.y = 5.0;
        fp.initialX = (Math.random() - 0.5) * 9.0;
        fp.mesh.position.x = fp.initialX;
      }
    }

    // 6. 3D Sparkle bursts
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const burst = this.burstParticles[i];
      const pos = burst.points.geometry.attributes.position.array;
      for (let j = 0; j < burst.velocities.length; j++) {
        const v = burst.velocities[j];
        pos[j * 3] += v.x;
        pos[j * 3 + 1] += v.y;
        pos[j * 3 + 2] += v.z;
        v.y -= 0.0008; // Gentle gravity
        v.multiplyScalar(0.97);
      }
      burst.points.geometry.attributes.position.needsUpdate = true;
      burst.life -= 0.022;
      burst.points.material.opacity = Math.max(0, burst.life);

      if (burst.life <= 0) {
        this.scene.remove(burst.points);
        burst.points.geometry.dispose();
        burst.points.material.dispose();
        this.burstParticles.splice(i, 1);
      }
    }

    // 7. Rain droplets
    if (this.isRaining && this.rainParticles) {
      const rainPos = this.rainParticles.geometry.attributes.position.array;
      for (let i = 0; i < rainPos.length; i += 3) {
        rainPos[i + 1] -= 0.18;
        if (rainPos[i + 1] < -0.5) {
          rainPos[i + 1] = 2.6 + Math.random() * 3.0;
          rainPos[i] = (Math.random() - 0.5) * 2.4;
          rainPos[i + 2] = (Math.random() - 0.5) * 2.4;
        }
      }
      this.rainParticles.geometry.attributes.position.needsUpdate = true;
    }

    // 8. Core light subtle warmth
    if (this.coreLight && !this.isRaining && this.sunburstBoost === 0) {
      this.coreLight.intensity = 1.9 + Math.sin(elapsedTime * 2.0) * 0.35;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

window.FlowerScene = FlowerScene;
