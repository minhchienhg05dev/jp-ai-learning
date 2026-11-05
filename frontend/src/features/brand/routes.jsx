// Trang giới thiệu bộ nhận diện thương hiệu.
import { lazy } from "react";

const BrandPage = lazy(() => import("./BrandPage"));

const routes = [{ path: "/thuong-hieu", element: <BrandPage />, access: "public", title: "Bộ nhận diện" }];

export default routes;
