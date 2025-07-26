import mongoose from "mongoose";
const Schema = mongoose.Schema;

const EventSchema = new Schema({
  username: {
    type: String,
    trim: true
  },
  type: {
    type: String,
    required: true,
  },
  env: {
    type: Object,
  },
  detail: {
    type: Object,
  }
}, {
    timestamps: true,
});

const Event = mongoose.model('Event', EventSchema);

export default Event;