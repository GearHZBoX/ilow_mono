import { SelfieSegmentation } from '@mediapipe/selfie_segmentation';

export class BackgroundBlurProcessor {
  private selfieSegmentation: SelfieSegmentation;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private backgroundCanvas: HTMLCanvasElement;
  private backgroundCtx: CanvasRenderingContext2D;
  private isEnabled: boolean = false;
  private blurAmount: number = 10;
  private isInitialized: boolean = false;

  constructor() {
    // 创建处理用的canvas
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d')!;

    // 创建背景处理用的canvas
    this.backgroundCanvas = document.createElement('canvas');
    this.backgroundCtx = this.backgroundCanvas.getContext('2d')!;

    // 初始化MediaPipe
    this.initMediaPipe();
  }

  private async initMediaPipe() {
    this.selfieSegmentation = new SelfieSegmentation({
      locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`;
      },
    });

    this.selfieSegmentation.setOptions({
      modelSelection: 1, // 0 for general model, 1 for landscape model
      selfieMode: true,
    });

    this.selfieSegmentation.onResults((results) => {
      this.processResults(results);
    });

    this.isInitialized = true;
  }

  private processResults(results: any) {
    if (!results.segmentationMask || !this.isEnabled) {
      return;
    }

    const { width, height } = results.image;
    this.canvas.width = width;
    this.canvas.height = height;
    this.backgroundCanvas.width = width;
    this.backgroundCanvas.height = height;

    // 绘制原始图像到背景canvas
    this.backgroundCtx.drawImage(results.image, 0, 0, width, height);

    // 应用模糊效果到背景
    this.backgroundCtx.filter = `blur(${this.blurAmount}px)`;
    this.backgroundCtx.drawImage(results.image, 0, 0, width, height);
    this.backgroundCtx.filter = 'none';

    // 清空主canvas
    this.ctx.clearRect(0, 0, width, height);

    // 绘制模糊背景
    this.ctx.drawImage(this.backgroundCanvas, 0, 0);

    // 使用分割蒙版绘制人物
    this.ctx.globalCompositeOperation = 'source-atop';
    this.ctx.drawImage(results.segmentationMask, 0, 0, width, height);

    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.drawImage(results.image, 0, 0, width, height);

    this.ctx.globalCompositeOperation = 'destination-in';
    this.ctx.drawImage(results.segmentationMask, 0, 0, width, height);

    this.ctx.globalCompositeOperation = 'destination-over';
    this.ctx.drawImage(this.backgroundCanvas, 0, 0);

    this.ctx.globalCompositeOperation = 'source-over';
  }

  public async processVideoFrame(
    video: HTMLVideoElement,
  ): Promise<HTMLCanvasElement> {
    if (!this.isInitialized) {
      // 如果还未初始化，返回原始视频帧
      const tempCanvas = document.createElement('canvas');
      const tempCtx = tempCanvas.getContext('2d')!;
      tempCanvas.width = video.videoWidth;
      tempCanvas.height = video.videoHeight;
      tempCtx.drawImage(video, 0, 0);
      return tempCanvas;
    }

    await this.selfieSegmentation.send({ image: video });
    return this.canvas;
  }

  public setEnabled(enabled: boolean) {
    this.isEnabled = enabled;
  }

  public setBlurAmount(amount: number) {
    this.blurAmount = Math.max(0, Math.min(50, amount));
  }

  public isReady(): boolean {
    return this.isInitialized;
  }

  public destroy() {
    if (this.selfieSegmentation) {
      this.selfieSegmentation.close();
    }
  }
}

// 创建视频流处理器
export class VideoStreamProcessor {
  private processor: BackgroundBlurProcessor;
  private outputStream: MediaStream | null = null;
  private isProcessing: boolean = false;

  constructor() {
    this.processor = new BackgroundBlurProcessor();
  }

  public async processStream(inputStream: MediaStream): Promise<MediaStream> {
    if (this.outputStream) {
      return this.outputStream;
    }

    const video = document.createElement('video');
    video.srcObject = inputStream;
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;

    // 等待视频加载
    await new Promise((resolve) => {
      video.onloadedmetadata = resolve;
    });

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // 创建输出流
    this.outputStream = canvas.captureStream(30);

    // 开始处理循环
    this.startProcessingLoop(video, canvas, ctx);

    return this.outputStream;
  }

  private async startProcessingLoop(
    video: HTMLVideoElement,
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
  ) {
    this.isProcessing = true;

    const processFrame = async () => {
      if (!this.isProcessing) return;

      try {
        const processedCanvas = await this.processor.processVideoFrame(video);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(processedCanvas, 0, 0, canvas.width, canvas.height);
      } catch (error) {
        console.error('处理视频帧时出错:', error);
        // 如果处理失败，绘制原始帧
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      }

      requestAnimationFrame(processFrame);
    };

    processFrame();
  }

  public setBlurEnabled(enabled: boolean) {
    this.processor.setEnabled(enabled);
  }

  public setBlurAmount(amount: number) {
    this.processor.setBlurAmount(amount);
  }

  public isReady(): boolean {
    return this.processor.isReady();
  }

  public stop() {
    this.isProcessing = false;
    this.processor.destroy();
    if (this.outputStream) {
      this.outputStream.getTracks().forEach((track) => track.stop());
      this.outputStream = null;
    }
  }
}
