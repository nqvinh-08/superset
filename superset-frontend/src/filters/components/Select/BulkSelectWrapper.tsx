
import { ComponentProps, createElement } from "react";
import { useSelector } from "react-redux";

const SelectFilter = require("./SelectFilterPlugin").default;
const PersistentBulkFilter = require("./PersistentBulkFilter").default;

type Root = {
  dashboardInfo?: { id?: number };
  nativeFilters?: {
    filters?: Record<string, { name?: string }>;
  };
};

export default function BulkSelectWrapper(
  props: ComponentProps<typeof SelectFilter>,
) {
  const filterId = props.formData.nativeFilterId;

  const enabled = useSelector((s: Root) =>
    Boolean(
      s.dashboardInfo?.id &&
      filterId &&
      s.nativeFilters?.filters?.[filterId]?.name?.startsWith("[Bulk] "),
    ),
  );

  if (enabled) {
    return createElement(PersistentBulkFilter, {
      ...(props as ComponentProps<typeof PersistentBulkFilter>),
    });
  }

  return createElement(SelectFilter, props);
}
