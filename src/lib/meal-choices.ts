// Reserved value for an explicit refusal, never a MenuOption ID.
// Empty/missing values still mean an incomplete choice in a draft.
export const NO_CHOICE = "__no_choice__";
export const NO_CHOICE_LABEL = "Nessuna scelta";

export function mealChoiceLabel(choice: {
  optionId: string;
  categoryName: string;
  optionName: string;
}) {
  return choice.optionId === NO_CHOICE
    ? `${choice.categoryName}: ${NO_CHOICE_LABEL}`
    : choice.optionName;
}
