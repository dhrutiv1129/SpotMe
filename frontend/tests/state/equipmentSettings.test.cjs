const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

// Use the real storage helper with an in-memory native storage adapter
const filename = path.resolve(__dirname, '../../src/state/equipmentSettings.ts');
const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, esModuleInterop: true},
}).outputText;

function setup() {
  const values = new Map();
  const storage = {
    async getItem(key) { return values.get(key) ?? null; },
    async setItem(key, value) { values.set(key, value); },
  };
  const exports = {};
  const run = vm.compileFunction(compiled, ['require', 'exports'], {filename});
  run(name => {
    assert.equal(name, '@react-native-async-storage/async-storage');
    return storage;
  }, exports);
  return {...exports, values, storage};
}

test('a new account gets fresh defaults without writing to storage', async () => {
  const {loadEquipmentSettings, values} = setup();
  const first = await loadEquipmentSettings(1);
  assert.deepEqual(first, {equipment: ['bodyweight', 'dumbbell'], beginnerOnly: false});
  first.equipment.push('barbell');
  assert.deepEqual((await loadEquipmentSettings(1)).equipment, ['bodyweight', 'dumbbell']);
  assert.equal(values.size, 0);
});

test('saved equipment and the beginner filter survive a later load', async () => {
  const {saveEquipmentSettings, loadEquipmentSettings} = setup();
  const settings = {equipment: ['bench', 'dumbbell'], beginnerOnly: true};
  await saveEquipmentSettings(1, settings);
  assert.deepEqual(await loadEquipmentSettings(1), settings);
});

test('switching accounts keeps each account equipment separate', async () => {
  const {saveEquipmentSettings, loadEquipmentSettings} = setup();
  const first = {equipment: ['bench'], beginnerOnly: true};
  const second = {equipment: ['barbell'], beginnerOnly: false};
  await saveEquipmentSettings(1, first);
  await saveEquipmentSettings(2, second);
  assert.deepEqual(await loadEquipmentSettings(1), first);
  assert.deepEqual(await loadEquipmentSettings(2), second);
  assert.deepEqual((await loadEquipmentSettings(3)).equipment, ['bodyweight', 'dumbbell']);
});

test('an empty saved selection stays empty instead of restoring defaults', async () => {
  const {saveEquipmentSettings, loadEquipmentSettings} = setup();
  await saveEquipmentSettings(1, {equipment: [], beginnerOnly: false});
  assert.deepEqual((await loadEquipmentSettings(1)).equipment, []);
});

test('loading keeps unfamiliar equipment names and removes duplicates', async () => {
  const {values, loadEquipmentSettings} = setup();
  values.set('spotme-equipment-v1-1', JSON.stringify({
    equipment: ['custom-machine', 'bench', 'bench'], beginnerOnly: true,
  }));
  assert.deepEqual(await loadEquipmentSettings(1), {
    equipment: ['custom-machine', 'bench'], beginnerOnly: true,
  });
});

for (const invalid of ['{', 'null', '{}', '{"equipment":[3],"beginnerOnly":false}',
  '{"equipment":[" "],"beginnerOnly":false}', '{"equipment":[],"beginnerOnly":"false"}']) {
  test(`invalid stored data is reported and preserved: ${invalid}`, async () => {
    const {values, loadEquipmentSettings} = setup();
    values.set('spotme-equipment-v1-1', invalid);
    await assert.rejects(loadEquipmentSettings(1), /equipment could not be loaded/);
    assert.equal(values.get('spotme-equipment-v1-1'), invalid);
  });
}

test('a storage read failure is reported instead of showing defaults', async () => {
  const {storage, loadEquipmentSettings} = setup();
  storage.getItem = async () => { throw new Error('Unavailable'); };
  await assert.rejects(loadEquipmentSettings(1), /equipment could not be loaded/);
});

test('a failed save preserves the old selection and can be retried', async () => {
  const {storage, saveEquipmentSettings, loadEquipmentSettings} = setup();
  const old = {equipment: ['bench'], beginnerOnly: false};
  const next = {equipment: ['dumbbell'], beginnerOnly: true};
  await saveEquipmentSettings(1, old);
  const write = storage.setItem;
  storage.setItem = async () => { throw new Error('Storage full'); };
  await assert.rejects(saveEquipmentSettings(1, next), /choices are still here/);
  assert.deepEqual(await loadEquipmentSettings(1), old);
  storage.setItem = write;
  await saveEquipmentSettings(1, next);
  assert.deepEqual(await loadEquipmentSettings(1), next);
});
