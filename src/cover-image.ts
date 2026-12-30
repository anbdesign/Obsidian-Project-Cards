// A synced file can resolve in the metadata cache before its bytes are available.
const delays = [1000, 4000];

export class CoverImage {
  private url = '';
  private timer?:number;
  private attempts = 0;

  constructor(private image:HTMLImageElement, private win:Window) {
    image.hidden = true;
    image.onerror = ()=>{
      image.hidden = true;
      if (!this.url || this.timer!==undefined || this.attempts>=delays.length) return;
      this.timer = win.setTimeout(()=>{
        this.timer = undefined;
        this.load();
      },delays[this.attempts++]);
    };
    image.onload = ()=>{ this.attempts = 0; };
  }

  private load() {
    this.image.hidden = false;
    this.image.src = this.url;
  }

  update(url:string) {
    if (url===this.url) {
      // Once the automatic retries end, a later data refresh can try again.
      if (url && this.image.hidden && this.timer===undefined) this.load();
      return;
    }
    this.cancel();
    this.url = url;
    this.attempts = 0;
    if (url) this.load();
    else {
      this.image.hidden = true;
      this.image.removeAttribute('src');
    }
  }

  private cancel() {
    if (this.timer!==undefined) this.win.clearTimeout(this.timer);
    this.timer = undefined;
  }

  dispose() {
    this.cancel();
    this.image.onload = this.image.onerror = null;
  }
}
