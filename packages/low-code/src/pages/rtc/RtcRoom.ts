import ee from 'event-emitter';
import { IRtcClient } from './RtcClient';

export interface Endpoint {
  eid: string;
  name?: string;
}

interface StandardResp<T extends any = any> {
  success: boolean;
  msg?: string;
  data?: T;
}

type EnterHandler = (rid: string, endpoint: Endpoint) => Promise<StandardResp>;
type LeaveHandler = (
  rid: string,
  endpoint: Pick<Endpoint, 'eid'>,
) => Promise<StandardResp>;

interface RoomOptions {
  rid: string;
  enter: EnterHandler;
  leave: LeaveHandler;
  endpoints: Endpoint[];
}

type IRTCRoomEventType = 'enter' | 'leave';

export class IRTCRoom {
  rid: string;
  _enter: EnterHandler;
  _leave: LeaveHandler;
  participants: Endpoint[];
  emitter = ee();

  constructor(options: RoomOptions) {
    const { rid, enter, leave } = options;
    this.rid = rid;
    this._enter = enter;
    this._leave = leave;
  }

  async enter(endpoint: Endpoint) {
    if (this.participants.find((p) => p.eid === endpoint.eid)) {
      throw new Error(`${endpoint.eid} already in room`);
    }
    const res = await this._enter(this.rid, endpoint);
    if (res.success) {
      this.participants.push(endpoint);
      this.emit('enter', {
        endpoint: { ...endpoint },
        participants: [...this.participants],
      });
    } else {
      throw new Error(`enter room failed, ${res.msg}`);
    }
  }

  async leave(endpoint: Endpoint) {
    if (!this.participants.find((p) => p.eid === endpoint.eid)) {
      console.log('already not in room');
      return;
    }
    const res = await this._leave(this.rid, endpoint);
    if (res.success) {
      this.participants.splice(
        this.participants.findIndex((p) => p.eid === endpoint.eid),
        1,
      );
      this.emit('leave', {
        endpoint: { ...endpoint },
        participants: [...this.participants],
      });
    } else {
      throw new Error(`leave room failed, ${res.msg}`);
    }
  }

  update(endpoints: Endpoint[]) {
    this.participants = endpoints;
  }

  on(event: IRTCRoomEventType, listener: ee.EventListener) {
    this.emitter.on(event, listener);
  }

  off(event: IRTCRoomEventType, listener: ee.EventListener) {
    this.emitter.off(event, listener);
  }

  once(event: IRTCRoomEventType, listener: ee.EventListener) {
    this.emitter.once(event, listener);
  }

  emit(event: IRTCRoomEventType, ...args: any[]) {
    this.emitter.emit(event, ...args);
  }
}

export default IRTCRoom;
