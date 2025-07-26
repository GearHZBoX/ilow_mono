import MessageBus from '../utils/messageBus';

const globalBus = new MessageBus({ log: true });

export default globalBus;
