// Test-only companion extension. Its SecretStorage belongs to a disposable profile.
exports.activate = function activate(context) {
  return { secrets: context.secrets };
};
