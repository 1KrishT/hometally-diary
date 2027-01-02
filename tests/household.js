// Regression tests for an existing household use all five service types.
// The onboarding tests run against an actual empty browser.
module.exports = function populateHousehold() {
  window.eval(`
    if (!data.length) {
      data = real = defaults();
      selected = data[0].id;
      if (!save()) throw new Error('Could not save test household');
      render();
    }
  `);
};
