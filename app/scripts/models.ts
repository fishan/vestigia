// Downloads the models of the assistant once: about 5.8 GB, or 2.1 GB for a computer with little memory (or with SMALL=1).
// After that they work on this computer without the internet.
// Every file is pinned by its checksum: a changed file is not used, wherever it comes from.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { cp, mkdir, readdir, rename, rm, statfs } from 'node:fs/promises'
import { totalmem } from 'node:os'
import { dirname, join } from 'node:path'
import { readConfig } from '../server/config.ts'
import { download } from './download.ts'

type Item = { name: string; ready: string; to: string; url: string; size: number; sha256: string; unpack?: boolean }

const { folder, ears } = readConfig(process.env).ai
const LLAMA = 'b13743'
const PROGRAMS: Record<string, [file: string, size: number, sha256: string]> = {
  'win32-x64': ['win-cpu-x64.zip', 27795455, 'd354478ffd7e390a97d56469e6d039cb6a3f83fee4152f612cd6c8afb0f153cb'],
  'win32-arm64': ['win-cpu-arm64.zip', 15617553, '2c18e75581fa7005228121b8533cbe2be481053df3004e8998cfd96c8bc38843'],
  'linux-x64': ['ubuntu-x64.tar.gz', 24847286, '910db3430bca5f117d9e559f05e361923911def07921426b2fb33f7c6d02b568'],
  'linux-arm64': ['ubuntu-arm64.tar.gz', 20275957, 'c817dc92be49a9b6222a744d902caa61ff1b26160d6b35be4ee0796d76a28a5f'],
  'darwin-arm64': ['macos-arm64.tar.gz', 17926853, 'fb427cec41ab9f33b0be11c321cf532b4e469b486a2db37fcaff3ae5c09f313d'],
}
/** At work the better model takes about 5 GB of memory. */
const small = Boolean(process.env.SMALL) || totalmem() < 12e9
const program = PROGRAMS[`${process.platform}-${process.arch}`]

const items: Item[] = [
  { name: 'Pauses in speech (Silero VAD, MIT)', ready: 'vad.onnx', to: 'vad.onnx', url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx', size: 643854, sha256: '9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6' },
  ...(program ? [
    { name: 'The program for the text model (llama.cpp, MIT)', ready: 'llama', to: 'llama', url: `https://github.com/ggml-org/llama.cpp/releases/download/${LLAMA}/llama-${LLAMA}-bin-${program[0]}`, size: program[1], sha256: program[2], unpack: true },
    small ? { name: 'The text model (Qwen3.5 2B, Apache-2.0)', ready: 'text.gguf', to: 'text.gguf', url: 'https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/f6d5376be1edb4d416d56da11e5397a961aca8ae/Qwen3.5-2B-Q4_K_M.gguf', size: 1280835840, sha256: 'aaf42c8b7c3cab2bf3d69c355048d4a0ee9973d48f16c731c0520ee914699223' }
      : { name: 'The text model (Gemma 4 E4B, Apache-2.0)', ready: 'gemma-4-e4b.gguf', to: 'gemma-4-e4b.gguf', url: 'https://huggingface.co/unsloth/gemma-4-E4B-it-GGUF/resolve/bfc15c382204943c3a8fff0c750b94ae2364d7a3/gemma-4-E4B-it-Q4_K_M.gguf', size: 4977171584, sha256: '85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87' },
  ] : []),
  // The encoder is what the server looks for, so it comes last.
  ...(ears === 'parakeet' ? ([
    ['tokens.txt', 93939, 'd58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d'],
    ['joiner.int8.onnx', 6355277, 'cbd02f3696e9944970111fb439d9c3fd365a80374565f13f2b9c7007d253fc98'],
    ['decoder.int8.onnx', 11845274, '0222a86147299d4dee90edf95b6d13827edb42ad8b7c9cf0b2582f030937c0b5'],
    ['encoder.int8.onnx', 653312901, '75746d7d8c3c386eb12e4a853f97bc821c577f2635aba078777ed3466c5dfd2f'],
  ] as const).map(([file, size, sha256]) => ({
    name: `Speech into text (NVIDIA Parakeet TDT 0.6B v3, CC-BY-4.0), ${file}`, ready: `parakeet/${file}`, to: `parakeet/${file}`, size, sha256,
    url: `https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/1b9656b62082e659d631466eedad15e7fa75b2e0/${file}`,
  })) : ([
    ['tokens.txt', 9982, '4af4f59269ff664ea6a55838b12fa0cb5e07bd5e019202b4d38b3fbc9275e923'],
    ['joiner.onnx', 2712927, '5dd00da87105cefba92ee239a04d6e1fdb8b22c3e8240223aa435da732828aee'],
    ['decoder.onnx', 4600143, 'af4b2b18119edd8886f7f1707e425fdf6d33b04fecee10694946c097b75073d2'],
    ['encoder.int8.onnx', 240077125, 'fb46dc31e87e4984dae9a2505dceb2cb9bf7b45dc12992dd09425dc0a773ce9d'],
  ] as const).map(([file, size, sha256]) => ({
    name: `Speech into text (GigaAM v4, MIT), ${file}`, ready: `speech/${file}`, to: `speech/${file}`, size, sha256,
    url: `https://huggingface.co/csukuangfj/sherpa-onnx-nemo-transducer-punct-giga-am-v4-ru-en-2026-11-28/resolve/963201ca6ea635f0c37efa8b1d1ab62f9b47cdb1/${file}`,
  }))),
]

/** Unpacks aside and moves into place, so a half-unpacked folder is never taken for a ready one. */
async function unpack(archive: string, target: string) {
  const aside = `${target}.new`
  await rm(aside, { recursive: true, force: true })
  await mkdir(aside, { recursive: true })
  // The tar of Windows itself also opens zip archives; the one from Git does not.
  const tar = process.platform === 'win32' ? join(process.env.SystemRoot ?? 'C:/Windows', 'System32/tar.exe') : 'tar'
  const { status } = spawnSync(tar, ['-xf', archive, '-C', aside], { stdio: 'inherit' })
  if (status !== 0) throw new Error('The archive could not be opened')
  const inside = await readdir(aside, { withFileTypes: true })
  const only = inside.length === 1 && inside[0]!.isDirectory() ? join(aside, inside[0]!.name) : aside
  await rm(target, { recursive: true, force: true })
  // A virus scanner may hold a fresh file for a moment; copying does not mind.
  await rename(only, target).catch(() => cp(only, target, { recursive: true }))
  await rm(aside, { recursive: true, force: true })
}

await mkdir(folder, { recursive: true })
const missing = items.filter((i) => !existsSync(join(folder, i.ready)))
const need = missing.reduce((sum, i) => sum + i.size * (i.unpack ? 3 : 1), 0)
const disk = await statfs(folder)
if (missing.length && disk.bavail * disk.bsize < need) {
  console.error(`Not enough space: ${(need / 1e9).toFixed(1)} GB is needed in ${folder}`)
  process.exit(1)
}
for (const item of missing) {
  console.log(`${item.name}: ${Math.max(1, Math.round(item.size / 1e6))} MB`)
  const file = join(folder, `${item.to.replaceAll('/', '-')}.part`)
  await download(item, file)
  if (item.unpack) {
    await unpack(file, join(folder, item.to))
    await rm(file, { force: true })
  } else {
    await mkdir(dirname(join(folder, item.to)), { recursive: true })
    await rename(file, join(folder, item.to))
  }
}
console.log(missing.length ? 'Everything is ready. Restart the app, and the assistant will appear.' : 'Everything is already here.')
