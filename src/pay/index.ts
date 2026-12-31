import { LIVE } from "../mode";
import { demoSource } from "./demo";
import { liveSource } from "./live";

export const paymentSource = LIVE ? liveSource : demoSource;
