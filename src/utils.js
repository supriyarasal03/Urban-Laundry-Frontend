// Turns an axios error into a readable message
export function errorMessage(err) {
  if (!err.response) return "Cannot reach the server. Please try again.";
  return err.response.data?.message || "Something went wrong. Please try again.";
}



// Formats a number as money, for example 1,250.00
export function money(value) {
  return Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}