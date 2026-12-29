// The part of the ear that lives in the browser's sound thread: hands over what
// the microphone hears in pieces of `size` samples, a whole number of the blocks
// the thread works in, and plays nothing itself.

class Ear extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.size = processorOptions.size;
    this.piece = new Float32Array(this.size);
    this.filled = 0;
    this.isOpen = true;
    this.port.onmessage = () => { this.isOpen = false; }; // the only thing it is ever told
  }

  /** @returns {boolean} whether the browser is to go on calling */
  process([[channel]]) {
    if (!this.isOpen) return false;
    if (!channel) return true; // the microphone has nothing to say at the moment
    this.piece.set(channel, this.filled);
    this.filled += channel.length;
    if (this.filled === this.size) {
      this.port.postMessage(this.piece, [this.piece.buffer]);
      this.piece = new Float32Array(this.size);
      this.filled = 0;
    }
    return true;
  }
}

registerProcessor("ear", Ear);
