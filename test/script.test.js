// script.js の現在の挙動を固定するテスト。
// index.html が CDN から読み込むものと同じ版の libphonenumber-js を使い、
// 最小限の window / document を用意した vm 上でスクリプトを実行する。
const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.join(__dirname, '..')
const read = file => fs.readFileSync(file, 'utf8')

const load = () => {
  const elements = { input: { value: '' }, output: { value: '' }, create: {} }
  const context = vm.createContext({ document: { getElementById: id => elements[id] } })
  context.window = context
  context.self = context
  vm.runInContext(read(require.resolve('libphonenumber-js/bundle/libphonenumber-js.min.js')), context)
  vm.runInContext(read(path.join(root, 'script.js')), context)
  context.window.onload()
  return elements
}

const convert = value => {
  const { input, output, create } = load()
  input.value = value
  create.onclick()
  return output.value
}

test('index.html とテストで libphonenumber-js の版が一致する', () => {
  const [, version] = read(path.join(root, 'index.html')).match(/libphonenumber-js\/([\d.]+)\//)
  assert.strictEqual(require(path.join(root, 'package.json')).devDependencies['libphonenumber-js'], version)
})

test('読み込み時にサンプル入力が設定される', () => {
  const lines = load().input.value.split('\n')
  assert.strictEqual(lines.length, 17)
  assert.strictEqual(lines[0], '0330000000')
})

const cases = [
  ['固定電話', '0330000000', '03-3000-0000'],
  ['携帯電話', '09012345678', '090-1234-5678'],
  ['フリーダイヤル', '0120000000', '0120-000-000'],
  ['市外局番4桁', '0764000000', '076-400-0000'],
  ['空白区切り', '076400 0 0 0 0', '076-400-0000'],
  ['ハイフン区切り', '0764-00-0000', '076-400-0000'],
  ['余分なハイフン', '07640-00----0----00', '076-400-0000'],
  ['全角数字の混在', '０76４00０00０', '076-400-0000'],
  ['空行', '', ''],
  ['桁不足', '076400000', '076400000(ERROR)'],
  ['0始まりでない', '1234-56-7890', '1234-56-7890(ERROR)'],
  ['国際番号', '+78005553535', '+78005553535(ERROR)'],
  ['数字以外', 'あいうえお', 'あいうえお(ERROR)'],
]

for (const [name, input, expected] of cases) {
  test(name, () => assert.strictEqual(convert(input), expected))
}

test('複数行は行ごとに変換し CRLF で連結する', () => {
  assert.strictEqual(convert('0330000000\r\n\n076`'), '03-3000-0000\r\n\r\n076`(ERROR)')
})
