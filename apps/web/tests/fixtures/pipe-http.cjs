// Optional restricted-runner transport. Keep Node's actual HTTP parsing,
// request bodies and child lifecycle, replace only the listening sockets.
// Native TCP / Unix sockets remain mandatory in the release check.
const { Duplex, duplexPair } = require('node:stream');
const { syncBuiltinESMExports } = require('node:module');

function local(server) {
  const { Agent, setGlobalDispatcher, getGlobalDispatcher } = require('undici');
  const old = getGlobalDispatcher();
  const agent = new Agent({
    connect(options, cb) {
      if (options.hostname !== '127.0.0.1') return cb(Error('unexpected fixture host'));
      const [client, peer] = duplexPair();
      server.emit('connection', peer);
      cb(null, client);
    },
  });
  setGlobalDispatcher(agent);
  return async () => {
    setGlobalDispatcher(old);
    await agent.destroy();
  };
}

// Each HTTP request has its own byte stream. Multiplex them over one IPC
// pipe per stand-in process. No stubbed answers or timers in this adapter.
function transport(channel, accept) {
  const streams = new Map();
  let next = 0;
  const make = (id) => {
    const stream = new Duplex({
      read() {},
      write(chunk, _, cb) {
        if (!channel.connected) return cb(Error('closed'));
        channel.send({ id, chunk: chunk.toString('base64') }, cb);
      },
      final(cb) {
        if (!channel.connected) return cb();
        channel.send({ id, chunk: null }, cb);
      },
    });
    stream.on('error', () => {});
    stream.once('close', () => streams.delete(id));
    streams.set(id, stream);
    return stream;
  };
  channel.on('message', ({ id, chunk }) => {
    let s = streams.get(id);
    if (!s && accept && chunk !== null) {
      s = make(id);
      accept(s);
    }
    if (s) s.push(chunk === null ? null : Buffer.from(chunk, 'base64'));
  });
  channel.on('disconnect', () => {
    for (const s of streams.values()) s.destroy(Error('stand-in exited'));
  });
  return () => make(++next);
}
function worker(server) {
  transport(process, (s) => server.emit('connection', s));
  process.once('disconnect', () => process.exit());
}
function connectMind() {
  const cp = require('node:child_process'),
    http = require('node:http');
  const spawn = cp.spawn,
    request = http.request,
    pipes = new Map();
  cp.spawn = function (cmd, args, options) {
    if (cmd !== 'llama-server') return spawn.apply(this, arguments);
    const at = args[args.indexOf('--host') + 1];
    const child = spawn(cmd, args, { ...options, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
    pipes.set(at, transport(child));
    child.once('exit', () => pipes.delete(at));
    return child;
  };
  http.request = function (options, cb) {
    if (!options?.socketPath) return request.apply(this, arguments);
    const pipe = pipes.get(options.socketPath);
    if (!pipe) throw Error('unknown stand-in socket');
    return request({ ...options, createConnection: pipe }, cb);
  };
  syncBuiltinESMExports();
  return () => {
    cp.spawn = spawn;
    http.request = request;
    syncBuiltinESMExports();
  };
}
module.exports = { local, worker, connectMind };
