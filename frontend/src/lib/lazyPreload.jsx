// Như React.lazy, nhưng có thêm .preload(). Trang đã tải sẵn thì hiện thẳng, không hiện "Đang tải..."
// (React.lazy luôn treo ở lần render đầu và React giữ màn chờ tối thiểu ~300 ms, kể cả khi code đã có sẵn).
import { lazy } from "react";

export function lazyPreload(factory) {
  let Loaded = null;
  let pending = null;
  const load = () =>
    (pending ??= factory().then((m) => {
      Loaded = m.default;
      return m;
    }));
  const Lazy = lazy(load);
  function Component(props) {
    return Loaded ? <Loaded {...props} /> : <Lazy {...props} />;
  }
  Component.preload = () => load().catch(() => {
    pending = null;
  });
  return Component;
}
