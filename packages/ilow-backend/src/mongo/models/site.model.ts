import mongoose from "mongoose";
const Schema = mongoose.Schema;

const SiteSchema = new Schema(
  {
    sitename: {
      type: String,
      trim: true,
      required: true,
    },
    path: {
      type: String,
      trim: true,
      required: true,
      unique: true,
    },
    uid: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: ["unPublished", "published", "updating", "banned"],
      default: "unPublished",
    },
    schema: {
      type: String,
      required: true,
    },
    versions: {
      type: [
        {
          version: String,
          schema: String,
          title: String,
        },
      ],
    },
    publishedVersion: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

const Site = mongoose.model("Site", SiteSchema);

export default Site;
