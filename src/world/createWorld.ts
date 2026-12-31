import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import type { Activity, CreateWorld, WallZone, Zone } from '../shared/contract';

// PLACEHOLDER GRAPHICS. The world/graphics side owns this folder and should replace all of this.

const VIEW_HEIGHT = 36;
const CLICK_TOLERANCE_PX = 5;
const WALL_COLOURS = { slab: 0x8fb8a8, vertical: 0xd8b27a, overhang: 0xc97b63 };
const WALL_TILT = { slab: -0.2, vertical: 0, overhang: 0.3 };
const ACTIVITY_COLOURS: Record<Activity, number> = {
  walking: 0x4f86c6,
  checkingIn: 0xf2c14e,
  climbing: 0xe4572e,
  resting: 0x76b041,
};

export const createWorld: CreateWorld = (container, layout) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x20262e);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x667788, 2));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(10, 20, 5);
  scene.add(sun);

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(layout.width, 0.2, layout.depth),
    new THREE.MeshStandardMaterial({ color: 0xb9bec5 }),
  );
  floor.position.y = -0.1;
  scene.add(floor);
  for (const zone of layout.zones) scene.add(buildZone(zone));

  // Equal x, y and z offsets with an orthographic camera give a true isometric view.
  const camera = new THREE.OrthographicCamera();
  camera.position.set(40, 43, 40);
  const controls = new MapControls(camera, renderer.domElement);
  controls.target.set(0, 3, 0);
  controls.enableRotate = false;
  controls.screenSpacePanning = true;
  controls.minZoom = 0.6;
  controls.maxZoom = 5;

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = container;
    if (width === 0 || height === 0) return;
    const halfHeight = VIEW_HEIGHT / 2;
    const halfWidth = halfHeight * (width / height);
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  };
  new ResizeObserver(resize).observe(container);
  resize();

  const bodyGeometry = new THREE.CapsuleGeometry(0.3, 1.1);
  const people = new Map<number, THREE.Mesh<THREE.CapsuleGeometry, THREE.MeshStandardMaterial>>();

  let selectListener: (id: number | null) => void = () => {};
  let pressedAt = { x: 0, y: 0 };
  renderer.domElement.addEventListener('pointerdown', (e) => {
    pressedAt = { x: e.clientX, y: e.clientY };
  });
  renderer.domElement.addEventListener('click', (e) => {
    if (Math.hypot(e.clientX - pressedAt.x, e.clientY - pressedAt.y) > CLICK_TOLERANCE_PX) return; // a drag
    const rect = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects([...people.values()])[0];
    selectListener(hit ? (hit.object.userData.customerId as number) : null);
  });

  return {
    render(state, deltaSeconds) {
      const present = new Set<number>();
      for (const customer of state.customers) {
        present.add(customer.id);
        let mesh = people.get(customer.id);
        if (!mesh) {
          mesh = new THREE.Mesh(bodyGeometry, new THREE.MeshStandardMaterial());
          mesh.userData.customerId = customer.id;
          people.set(customer.id, mesh);
          scene.add(mesh);
        }
        mesh.position.set(customer.position.x, customer.activity === 'climbing' ? 2 : 0.85, customer.position.z);
        mesh.material.color.setHex(ACTIVITY_COLOURS[customer.activity]);
      }
      for (const [id, mesh] of people) {
        if (present.has(id)) continue;
        scene.remove(mesh);
        mesh.material.dispose();
        people.delete(id);
      }
      controls.update(deltaSeconds);
      renderer.render(scene, camera);
    },
    onSelectCustomer(listener) {
      selectListener = listener;
    },
  };
};

function buildZone(zone: Zone): THREE.Object3D {
  if (zone.kind === 'wall') return buildWall(zone);
  const height = zone.kind === 'reception' ? 1.1 : 0.15;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(zone.width, height, zone.kind === 'reception' ? 1 : zone.depth),
    new THREE.MeshStandardMaterial({ color: zone.kind === 'reception' ? 0x6b4f3a : 0x7a6fa0 }),
  );
  mesh.position.set(zone.x, height / 2, zone.z);
  return mesh;
}

function buildWall(zone: WallZone): THREE.Object3D {
  const group = new THREE.Group();
  const acrossX = zone.facing === '+z';
  const span = acrossX ? zone.width : zone.depth;
  const thickness = acrossX ? zone.depth : zone.width;

  const mat = new THREE.Mesh(
    new THREE.BoxGeometry(span, 0.2, thickness),
    new THREE.MeshStandardMaterial({ color: 0x3d5a80 }),
  );
  mat.position.y = 0.1;

  const panelGeometry = new THREE.BoxGeometry(span, zone.height, 0.3);
  panelGeometry.translate(0, zone.height / 2, 0); // tilt from the bottom edge
  const panel = new THREE.Mesh(panelGeometry, new THREE.MeshStandardMaterial({ color: WALL_COLOURS[zone.angle] }));
  panel.position.z = -thickness / 2;
  panel.rotation.x = WALL_TILT[zone.angle];

  group.add(mat, panel);
  group.position.set(zone.x, 0, zone.z);
  if (!acrossX) group.rotation.y = Math.PI / 2;
  return group;
}
