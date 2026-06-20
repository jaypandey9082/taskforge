import { Composition } from "remotion";
import { TaskForgePitch } from "./TaskForgePitch";

export const RemotionRoot = () => {
  return (
    <Composition
      component={TaskForgePitch}
      durationInFrames={720}
      fps={30}
      height={1080}
      id="TaskForgePitch"
      width={1920}
    />
  );
};
