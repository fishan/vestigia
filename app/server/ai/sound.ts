/**
 * The converter reads hundreds of kinds of files. A browser records only a few of them, so only these are let in:
 * the rest is of no use here and only gives room for tricks.
 */
export const ONLY_RECORDINGS = [
  '-format_whitelist', 'matroska,webm,mov,mp4,m4a,3gp,3g2,mj2,ogg',
  // Only sound is decoded. The two video recordings made while video was on still give their sound for the text.
  '-codec_whitelist', 'opus,libopus,aac,aac_fixed,vorbis,libvorbis,mp3,mp3float',
]

/** A browser writes more than four kilobits a second even in silence. */
const BYTES_PER_SECOND = 500
/**
 * How long a recording of this size can last. A tiny file that claims to last for hours is read no further than that,
 * so that it cannot fill the disk with a copy, or keep the assistant busy for nothing.
 */
export const longestOf = (bytes: number) => Math.ceil(Math.max(bytes, 2 ** 20 / 16) / BYTES_PER_SECOND)
export const noLonger = (bytes: number) => ['-t', String(longestOf(bytes))]
