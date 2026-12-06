/* eslint-env jest */
const { EventEmitter } = require("events");
const { startSseKeepalive } = require("../../../utils/helpers/chat/responses");

describe("startSseKeepalive", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("writes SSE keepalive comments periodically and stops when cleared or closed", () => {
    const res = new EventEmitter();
    res.writableEnded = false;
    res.destroyed = false;
    res.writes = [];
    res.write = jest.fn((chunk) => {
      res.writes.push(chunk);
      return true;
    });

    const stop = startSseKeepalive(res, 1000);
    jest.advanceTimersByTime(2500);
    expect(res.writes).toEqual([": keepalive\n\n", ": keepalive\n\n"]);

    stop();
    jest.advanceTimersByTime(3000);
    expect(res.writes).toHaveLength(2);
  });

  it("stops writing once response closes or ends", () => {
    const res = new EventEmitter();
    res.writableEnded = false;
    res.destroyed = false;
    res.writes = [];
    res.write = jest.fn((chunk) => {
      res.writes.push(chunk);
      return true;
    });

    startSseKeepalive(res, 1000);
    jest.advanceTimersByTime(1000);
    expect(res.writes).toHaveLength(1);

    res.writableEnded = true;
    res.emit("close");
    jest.advanceTimersByTime(3000);
    expect(res.writes).toHaveLength(1);
  });
});
