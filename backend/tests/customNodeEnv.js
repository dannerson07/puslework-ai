const NodeEnvironment = require("jest-environment-node").TestEnvironment;

class CustomNodeEnvironment extends NodeEnvironment {
  async setup() {
    await super.setup();
    this.global.Uint8Array = Uint8Array;
    this.global.ArrayBuffer = ArrayBuffer;
  }
}

module.exports = CustomNodeEnvironment;
