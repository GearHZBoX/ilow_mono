export async function getMediaStream() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });

    return stream;
  } catch (err) {
    console.error('获取设备失败:', err);
  }
}

export function releasePeerConnection(
  pc: RTCPeerConnection,
  sideEffects = false,
) {
  if (pc instanceof IRTCPeerConnection) {
    pc._abortCtl.abort();
  }
  if (sideEffects) {
    pc.getSenders().forEach((sender) => {
      if (sender.track) sender.track.stop();
    });
  }
  pc.close();
  pc.onicecandidate = null;
  pc.ontrack = null;
}

export class IRTCPeerConnection extends RTCPeerConnection {
  _abortCtl: AbortController = new AbortController();
}
