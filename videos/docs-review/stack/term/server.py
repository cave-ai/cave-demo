import asyncio, fcntl, json, os, pty, struct, termios, sys
import websockets
CMD = sys.argv[1:]
async def handler(ws):
    first = json.loads(await ws.recv())
    pid, fd = pty.fork()
    if pid == 0:
        os.environ["TERM"] = "xterm-256color"; os.environ["COLORTERM"] = "truecolor"
        os.execvp(CMD[0], CMD)
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", first["rows"], first["cols"], 0, 0))
    loop = asyncio.get_running_loop(); q = asyncio.Queue()
    loop.add_reader(fd, lambda: q.put_nowait(os.read(fd, 65536)) if True else None)
    async def pump():
        while True:
            await ws.send(await q.get())
    t = asyncio.create_task(pump())
    try:
        async for m in ws:
            m = json.loads(m)
            if "d" in m: os.write(fd, m["d"].encode())
    finally:
        t.cancel(); loop.remove_reader(fd)
async def main():
    async with websockets.serve(handler, "127.0.0.1", 7682): await asyncio.Future()
asyncio.run(main())
