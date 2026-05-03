import {
  DeliveryDiscountSelectionStrategy,
  DiscountClass,
} from "../generated/api";

/**
  * @typedef {import("../generated/api").DeliveryInput} RunInput
  * @typedef {import("../generated/api").CartDeliveryOptionsDiscountsGenerateRunResult} CartDeliveryOptionsDiscountsGenerateRunResult
  */

/**
  * @param {RunInput} input
  * @returns {CartDeliveryOptionsDiscountsGenerateRunResult}
  */
export function cartDeliveryOptionsDiscountsGenerateRun(input) {
  const EMPTY_OPERATIONS = { operations: [] };

  const firstDeliveryGroup = input.cart.deliveryGroups[0];
  if (!firstDeliveryGroup) {
    return EMPTY_OPERATIONS;
  }

  // 1. Parse configuration from metafield
  let config = {};
  try {
    const metafieldValue = input.discount.metafield?.value;
    if (metafieldValue) {
      config = JSON.parse(metafieldValue);
    } else {
      config = { status: "Active", freeShipping: false, shippingDiscountPercentage: 0 };
    }
  } catch (e) {
    return EMPTY_OPERATIONS;
  }

  // 2. Rule: If config.enabled (status) is false -> return empty
  if (config.status === "Inactive" || config.enabled === false) {
    return EMPTY_OPERATIONS;
  }

  const hasShippingDiscountClass = input.discount.discountClasses.includes(DiscountClass.Shipping);
  if (!hasShippingDiscountClass) {
    return EMPTY_OPERATIONS;
  }

  // 3. Logic for Shipping Discounts
  let shippingPercentage = 0;
  if (config.freeShipping === true || config.getDiscountType === "free") {
    shippingPercentage = 100;
  } else {
    shippingPercentage = parseFloat(config.shippingDiscountPercentage || config.getValue || 0);
  }

  if (shippingPercentage > 0) {
    return {
      operations: [
        {
          deliveryDiscountsAdd: {
            candidates: [
              {
                message: config.title || "Shipping Discount",
                targets: [{ deliveryGroup: { id: firstDeliveryGroup.id } }],
                value: { percentage: { value: shippingPercentage } },
              },
            ],
            selectionStrategy: DeliveryDiscountSelectionStrategy.All,
          },
        },
      ],
    };
  }

  return EMPTY_OPERATIONS;
}