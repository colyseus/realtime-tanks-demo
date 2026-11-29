import { Client, Room } from "@colyseus/sdk";

export class Network {
  client: Client;
  room!: Room;

  constructor(serverUrl: string) {
    this.client = new Client(serverUrl);
  }

  async connect(roomId: string | null, newMatch: boolean): Promise<Room> {
    if (roomId) this.room = await this.client.joinById(roomId);
    else if (newMatch) this.room = await this.client.create("battle");
    else this.room = await this.client.joinOrCreate("battle");
    return this.room;
  }

  sendMove(x: number, y: number) {
    this.room?.send("move", { x, y });
  }

  sendMoveTo(x: number, y: number) {
    this.room?.send("moveTo", { x, y });
  }

  sendTarget(angle: number) {
    this.room?.send("target", angle);
  }

  sendShoot(shooting: boolean) {
    this.room?.send("shoot", shooting);
  }

  sendName(name: string) {
    this.room?.send("name", name);
  }
}
