import {
  DiscountClass,
  OrderDiscountSelectionStrategy,
  ProductDiscountSelectionStrategy,
} from '../generated/api';

/**
  * @typedef {import("../generated/api").CartInput} RunInput
  * @typedef {import("../generated/api").CartLinesDiscountsGenerateRunResult} CartLinesDiscountsGenerateRunResult
  */

/**
  * @param {RunInput} input
  * @returns {CartLinesDiscountsGenerateRunResult}
  */
export function cartLinesDiscountsGenerateRun(input) {
  const EMPTY_OPERATIONS = { operations: [] };

  if (!input.cart.lines.length) {
    return EMPTY_OPERATIONS;
  }

  // 1. Parse configuration from metafield
  let config = {};
  try {
    const metafieldValue = input.discount.metafield?.value;
    if (metafieldValue) {
      config = JSON.parse(metafieldValue);
    } else {
      // Safe defaults matching admin panel default state
      config = {
        status: "Active",
        buyType: "quantity",
        getDiscountType: "percentage",
        buyAmount: 0,
        buyQuantity: 0,
        getValue: 0,
        applyToHighestValue: false
      };
    }
  } catch (e) {
    return EMPTY_OPERATIONS;
  }

  // 2. Rule: If config.enabled (status) is false -> return empty
  if (config.status === "Inactive" || config.enabled === false) {
    return EMPTY_OPERATIONS;
  }

  const cartSubtotal = input.cart.lines.reduce(
    (acc, line) => acc + parseFloat(line.cost.subtotalAmount.amount),
    0
  );

  // 3. Rule: If cart subtotal < minCartValue (buyAmount) -> return empty
  const minCartValue = parseFloat(config.buyAmount || config.minCartValue || 0);
  if (cartSubtotal < minCartValue) {
    return EMPTY_OPERATIONS;
  }

  const hasOrderDiscountClass = input.discount.discountClasses.includes(DiscountClass.Order);
  const hasProductDiscountClass = input.discount.discountClasses.includes(DiscountClass.Product);

  const operations = [];

  // Logic for Order Discounts
  if (hasOrderDiscountClass) {
    const orderPercentage = parseFloat(config.getValue || config.orderDiscountPercentage || 0);
    const orderMessage = config.orderDiscountMessage || config.title || "Order Discount";

    if (orderPercentage > 0) {
      operations.push({
        orderDiscountsAdd: {
          candidates: [
            {
              message: orderMessage,
              targets: [{ orderSubtotal: { excludedCartLineIds: [] } }],
              value: { percentage: { value: orderPercentage } },
            },
          ],
          selectionStrategy: OrderDiscountSelectionStrategy.First,
        },
      });
    }
  }

  // Logic for Product Discounts
  if (hasProductDiscountClass) {
    const productPercentage = parseFloat(config.getValue || config.productDiscountPercentage || 0);
    const productMessage = config.productDiscountMessage || config.title || "Product Discount";
    const applyToHighest = config.applyToHighestValue === true;

    if (productPercentage > 0) {
      let targets = [];
      
      if (applyToHighest) {
        // Target only the single highest subtotal line
        const maxCartLine = input.cart.lines.reduce((maxLine, line) => {
          return parseFloat(line.cost.subtotalAmount.amount) > parseFloat(maxLine.cost.subtotalAmount.amount)
            ? line
            : maxLine;
        }, input.cart.lines[0]);
        targets = [{ cartLine: { id: maxCartLine.id } }];
      } else {
        // Target every cart line (or filtered by products if implemented in UI)
        targets = input.cart.lines.map(line => ({ cartLine: { id: line.id } }));
      }

      operations.push({
        productDiscountsAdd: {
          candidates: [
            {
              message: productMessage,
              targets: targets,
              value: { percentage: { value: orderPercentage } }, // Note: Using the same getValue logic as admin panel
            },
          ],
          selectionStrategy: ProductDiscountSelectionStrategy.First,
        },
      });
    }
  }

  return { operations };
}