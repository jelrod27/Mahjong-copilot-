import { permanentRedirect } from 'next/navigation';

export default function PlayRoomPage() {
  permanentRedirect('/multiplayer/lobby');
}
