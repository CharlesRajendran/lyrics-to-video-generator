import { describe, expect, it } from 'vitest';
import { getCandidateEncoders } from '../../src/main/services/encoderProbe';
import { parseProgressChunk, resolvePlatformDir } from '../../src/main/services/ffmpegRunner';
import { isDemuxerBlocked, parseFrameRate } from '../../src/main/services/mediaIngestService';

describe('main service helpers', () => {
  it('maps Node platforms to electron-builder OS directory names', () => {
    expect(resolvePlatformDir('darwin', 'arm64')).toBe('mac-arm64');
    expect(resolvePlatformDir('win32', 'x64')).toBe('win-x64');
    expect(resolvePlatformDir('linux', 'x64')).toBe('linux-x64');
  });

  it('parses FFmpeg -progress pipe:1 chunks', () => {
    expect(parseProgressChunk('frame=90\nout_time_us=3000000\nprogress=continue\n')).toEqual({
      outTimeSec: 3,
      isEnd: false
    });
    expect(parseProgressChunk('out_time_us=10000000\nprogress=end\n')).toEqual({
      outTimeSec: 10,
      isEnd: true
    });
    expect(parseProgressChunk('fps=30.0\n')).toBeNull();
  });

  it('blocks playlist and streaming demuxers while allowing standard media containers', () => {
    expect(isDemuxerBlocked('hls,applehttp')).toBe(true);
    expect(isDemuxerBlocked('concat')).toBe(true);
    expect(isDemuxerBlocked('sdp')).toBe(true);
    expect(isDemuxerBlocked('mov,mp4,m4a,3gp,3g2,mj2')).toBe(false);
    expect(isDemuxerBlocked('mp3')).toBe(false);
    expect(isDemuxerBlocked(undefined)).toBe(true);
  });

  it('parses rational and decimal frame rates safely', () => {
    expect(parseFrameRate('30000/1001')).toBeCloseTo(29.97, 2);
    expect(parseFrameRate('30/1')).toBe(30);
    expect(parseFrameRate('0/0')).toBe(30);
  });

  it('includes VAAPI device/hwupload on Linux and libopenh264 + libvpx-vp9 fallbacks on all platforms', () => {
    const linux = getCandidateEncoders('linux');
    expect(linux[0].capability.encoder).toBe('h264_vaapi');
    expect(linux[0].preInputArgs).toContain('-vaapi_device');
    expect(linux[0].videoFilterPrefix).toBe('format=nv12,hwupload');

    const mac = getCandidateEncoders('darwin');
    expect(mac.map((c) => c.capability.encoder)).toEqual([
      'h264_videotoolbox',
      'libopenh264',
      'libvpx-vp9'
    ]);
    expect(mac[2].capability.requiresQuickTimeNotice).toBe(true);
  });
});
