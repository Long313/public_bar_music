// Local PeerJS signalling server for testing the P2P lounge build (npm run peer).
import { PeerServer } from 'peer';
const port = Number(process.env.PEER_PORT ?? 9000);
PeerServer({ port, path: '/peerjs' }, () => console.log(`[peer] signalling on http://localhost:${port}/peerjs`));
