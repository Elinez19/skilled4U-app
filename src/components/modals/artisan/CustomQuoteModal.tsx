import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../../../constants/theme";
import { ArtisanJobRequest } from "../../../data/artisans";
import { GlossyButton } from "../../motion/GlossyButton";
import { GlossySelectDropdown } from "../../motion/GlossyDropdownAction";
import { GlossyCheckbox, GlossyInput } from "../../motion/GlossyFormControls";
import { BaseBottomSheet } from "../common/BaseBottomSheet";

export interface CustomQuoteData {
  jobId: string;
  laborFee: number;
  materialsFee: number;
  duration: string;
  note: string;
}

interface CustomQuoteModalProps {
  visible: boolean;
  job: ArtisanJobRequest | null;
  onClose: () => void;
  onSubmitQuote: (quote: CustomQuoteData) => void;
}

const DURATION_OPTIONS = [
  { id: "1-2 Hours", label: "1–2 Hours", subtitle: "Quick same-day completion", icon: "flash-outline" as const },
  { id: "3-5 Hours", label: "3–5 Hours", subtitle: "Half-day installation or repair", icon: "time-outline" as const },
  { id: "Full Day", label: "Full Day", subtitle: "Comprehensive job scope", icon: "sunny-outline" as const },
  { id: "Multi-day", label: "Multi-day", subtitle: "Scheduled across 2+ visits", icon: "calendar-outline" as const },
];

export function CustomQuoteModal({
  visible,
  job,
  onClose,
  onSubmitQuote,
}: CustomQuoteModalProps) {
  const [laborFee, setLaborFee] = useState("18000");
  const [materialsFee, setMaterialsFee] = useState("5000");
  const [selectedDuration, setSelectedDuration] = useState("1-2 Hours");
  const [note, setNote] = useState("");
  const [includesWarranty, setIncludesWarranty] = useState(true);

  if (!job) return null;

  const totalQuote =
    (parseInt(laborFee, 10) || 0) + (parseInt(materialsFee, 10) || 0);

  const handleSubmit = () => {
    onSubmitQuote({
      jobId: job.id,
      laborFee: parseInt(laborFee, 10) || 0,
      materialsFee: parseInt(materialsFee, 10) || 0,
      duration: selectedDuration,
      note: includesWarranty
        ? `${note.trim() ? `${note.trim()} • ` : ""}Includes 14-day workmanship guarantee.`
        : note.trim(),
    });
    onClose();
  };

  return (
    <BaseBottomSheet
      visible={visible}
      onClose={onClose}
      title="Custom Quote"
      subtitle={`Proposal for ${job.title}`}
      maxHeight="88%"
      footer={
        <GlossyButton
          title="Submit Quote to Client"
          rightBadge={`₦${totalQuote.toLocaleString()}`}
          variant="blue"
          size="md"
          rightIcon="arrow-forward"
          onPress={handleSubmit}
        />
      }
    >
      {/* Client Budget Reference */}
      <View style={styles.budgetCard}>
        <Text style={styles.budgetLabel}>Client&apos;s Suggested Budget</Text>
        <Text style={styles.budgetValue}>{job.budget}</Text>
      </View>

      <GlossyInput
        label="Labor & Service Fee (₦)"
        leftIcon="cash-outline"
        value={laborFee}
        onChangeText={(t) => setLaborFee(t.replace(/[^0-9]/g, ""))}
        keyboardType="numeric"
        placeholder="0"
      />

      <GlossyInput
        label="Estimated Materials / Spare Parts (₦)"
        leftIcon="construct-outline"
        value={materialsFee}
        onChangeText={(t) => setMaterialsFee(t.replace(/[^0-9]/g, ""))}
        keyboardType="numeric"
        placeholder="0"
      />

      <GlossySelectDropdown
        label="Estimated Completion Time"
        selectedId={selectedDuration}
        onSelect={setSelectedDuration}
        options={DURATION_OPTIONS}
      />

      <GlossyInput
        label="Note to Client"
        optionalTag="(Explain what's included)"
        value={note}
        onChangeText={setNote}
        placeholder="E.g., Includes replacement gasket, sealant, and pressure testing..."
        multiline
        numberOfLines={3}
      />

      <GlossyCheckbox
        label="Include 14-day workmanship guarantee"
        subtitle="Increases client acceptance rate"
        checked={includesWarranty}
        onToggle={setIncludesWarranty}
        style={{ marginBottom: 14 }}
      />

      {/* Total Quote Box */}
      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Total Proposed Quote</Text>
        <Text style={styles.totalValue}>₦{totalQuote.toLocaleString()}</Text>
      </View>
    </BaseBottomSheet>
  );
}

const styles = StyleSheet.create({
  budgetCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStroke,
    borderRadius: 20,
    borderCurve: "continuous",
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginBottom: 16,
  },
  budgetLabel: {
    fontFamily: "Poppins-Medium",
    fontSize: 12.5,
    color: colors.brand.slate,
  },
  budgetValue: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.ink,
    fontVariant: ["tabular-nums"],
  },
  totalCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.brand.iceTint,
    borderWidth: 1,
    borderColor: colors.brand.glassStrokeStrong,
    borderRadius: 22,
    borderCurve: "continuous",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  totalLabel: {
    fontFamily: "Poppins-Bold",
    fontSize: 14,
    color: colors.brand.ink,
  },
  totalValue: {
    fontFamily: "Poppins-Bold",
    fontSize: 18,
    color: colors.brand.royal,
    fontVariant: ["tabular-nums"],
  },
});
