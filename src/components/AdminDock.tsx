import { NavLink } from "react-router-dom";
import { useI18n } from "../i18n/I18nProvider";

/** Admin stays reachable at the bottom of the page, outside the top Home Screen menu. */
export function AdminDock() {
  const { t } = useI18n();

  return (
    <div className="admin-dock">
      <NavLink to="/admin" className="admin-dock-btn">
        {t("nav.admin")}
      </NavLink>
    </div>
  );
}
