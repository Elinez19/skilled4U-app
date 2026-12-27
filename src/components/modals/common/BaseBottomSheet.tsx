import React from "react";
import { SpringBottomSheet, SpringBottomSheetProps } from "../../motion/SpringBottomSheet";

export type BaseBottomSheetProps = SpringBottomSheetProps;

// Upgraded BaseBottomSheet: delegates to our UI-thread SpringBottomSheet so all 14+ modals
// across Skilled4U automatically gain frosted blur backdrops, drag-to-dismiss gestures, and glossy chrome.
export function BaseBottomSheet(props: BaseBottomSheetProps) {
  return <SpringBottomSheet {...props} />;
}
