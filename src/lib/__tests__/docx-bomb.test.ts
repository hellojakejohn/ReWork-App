import { describe, expect, it } from 'vitest'
import { deflateRawSync } from 'node:zlib'
import { docxUnpackedBytes, extractDocxText, UnreadableFileError } from '@/lib/resume-source-text'

// A one-file zip whose central directory claims `claimed` bytes unpacked.
function zipClaiming(claimed: number): Buffer {
  const name = Buffer.from('word/document.xml')
  const data = deflateRawSync(Buffer.from('x'))
  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(8, 8)
  local.writeUInt32LE(data.length, 18)
  local.writeUInt32LE(1, 22)
  local.writeUInt16LE(name.length, 26)
  const central = Buffer.alloc(46)
  central.writeUInt32LE(0x02014b50, 0)
  central.writeUInt16LE(8, 10)
  central.writeUInt32LE(data.length, 20)
  central.writeUInt32LE(claimed, 24)
  central.writeUInt16LE(name.length, 28)
  const body = Buffer.concat([local, name, data])
  const cd = Buffer.concat([central, name])
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(1, 8)
  end.writeUInt16LE(1, 10)
  end.writeUInt32LE(cd.length, 12)
  end.writeUInt32LE(body.length, 16)
  return Buffer.concat([body, cd, end])
}

describe('docx size guard', () => {
  it('adds up what the zip claims to hold', () => {
    expect(docxUnpackedBytes(zipClaiming(5000))).toBe(5000)
    expect(docxUnpackedBytes(Buffer.from('not a zip at all'))).toBe(0)
  })
  it('refuses a zip bomb before unpacking', async () => {
    await expect(extractDocxText(zipClaiming(600 * 1024 * 1024))).rejects.toBeInstanceOf(UnreadableFileError)
  })
})
