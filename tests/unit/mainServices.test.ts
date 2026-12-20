import { describe, expect, it } from 'vitest';
import { getCandidateEncoders } from '../../src/main/services/encoderProbe';
import { parseProgressChunk, resolvePlatformDir } from '../../src/main/services/ffmpegRunner';
import { isDemuxerBlocked, parseFrameRate } from '../../src/main/services/mediaIngestService';
import { normalizePixabayHits } from '../../src/main/services/pixabayService';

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

  it('normalizes Pixabay video API hits and skips malformed entries', () => {
    const res = normalizePixabayHits({
      totalHits: 2,
      hits: [
        {
          id: 12345,
          tags: 'rain, night, calm',
          duration: 14,
          user: 'nature_creator',
          pageURL: 'https://pixabay.com/videos/id-12345/',
          videos: {
            large: {
              url: 'https://cdn.pixabay.com/video/12345_large.mp4',
              width: 1920,
              height: 1080,
              thumbnail: 'https://i.vimeocdn.com/video/12345_640x360.jpg'
            }
          }
        },
        {
          id: 99999,
          tags: 'broken entry without videos'
        }
      ]
    });

    expect(res.totalHits).toBe(2);
    expect(res.hits).toHaveLength(1);
    expect(res.hits[0].id).toBe(12345);
    expect(res.hits[0].width).toBe(1920);
    expect(res.hits[0].videoUrl).toContain('12345_large.mp4');
    expect(res.hits[0].previewUrl).toContain('12345_large.mp4');
  });
});
