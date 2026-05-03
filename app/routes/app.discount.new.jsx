import { Page, Layout, Card, Text, BlockStack, Button, PageActions, Banner } from "@shopify/polaris";
import { useNavigate, useSearchParams, useSubmit, redirect, useNavigation, useActionData } from "react-router";
import { authenticate } from "../shopify.server";
import All_Discounts from "../config/All_Discounts";
import Bogo from "../components/DiscountForms/Bogo";
import { useState } from "react";

export const action = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const type = formData.get("type");
  const title = formData.get("title");
  const configuration = JSON.parse(formData.get("configuration") || "{}");

  // 1. Get the Function ID
  const appResponse = await admin.graphql(`
    query {
      shopifyFunctions(first: 10) {
        nodes {
          id
          title
        }
      }
    }
  `);
  const appData = await appResponse.json();
  const functions = appData.data?.shopifyFunctions?.nodes || [];
  
  // Find by title or just take the first one if only one exists
  let functionId = functions.find(f => f.title.toLowerCase().includes("discount"))?.id;
  if (!functionId && functions.length === 1) {
    functionId = functions[0].id;
  }

  if (!functionId) {
    console.error("No functions found. App Data:", JSON.stringify(appData));
    return { error: "Could not find your Shopify Function ID. Please ensure the extension is deployed." };
  }

  // 2. Create the native Shopify Discount object
  const discountResponse = await admin.graphql(`
    mutation discountAutomaticAppCreate($automaticAppDiscount: DiscountAutomaticAppInput!) {
      discountAutomaticAppCreate(automaticAppDiscount: $automaticAppDiscount) {
        automaticAppDiscount {
          discountId
        }
        userErrors {
          field
          message
        }
      }
    }
  `, {
    variables: {
      automaticAppDiscount: {
        title: title,
        functionId: functionId,
        startsAt: new Date().toISOString(),
        discountClasses: ["PRODUCT", "ORDER", "SHIPPING"],
        combinesWith: {
          orderDiscounts: true,
          productDiscounts: true,
          shippingDiscounts: true
        }
      }
    }
  });

  const discountResult = await discountResponse.json();
  const userErrors = discountResult.data?.discountAutomaticAppCreate?.userErrors || [];
  const nativeDiscountId = discountResult.data?.discountAutomaticAppCreate?.automaticAppDiscount?.discountId;

  if (userErrors.length > 0 || !nativeDiscountId) {
    console.error("Discount Creation Errors:", userErrors);
    return { error: userErrors[0]?.message || "Failed to create native discount" };
  }

  // 3. Save configuration back to the SHOP metafield (for dashboard list)
  const shopResponse = await admin.graphql(`
    query {
      shop {
        id
        metafield(namespace: "discount_engine", key: "all_discount") {
          value
        }
      }
    }
  `);
  const shopResult = await shopResponse.json();
  const existingDiscounts = JSON.parse(shopResult.data.shop.metafield?.value || "[]");

  // Handle duplicate titles
  let uniqueTitle = title;
  let counter = 1;
  while (existingDiscounts.some(d => d.title === uniqueTitle)) {
    uniqueTitle = `${title} (${counter})`;
    counter++;
  }

  const newDiscountEntry = {
    id: nativeDiscountId,
    title: uniqueTitle,
    type,
    status: "Active",
    ...configuration
  };
  const updatedDiscounts = [...existingDiscounts, newDiscountEntry];

  // Update native discount title if it was changed for uniqueness
  if (uniqueTitle !== title) {
    await admin.graphql(`
      mutation discountAutomaticAppUpdate($id: ID!, $automaticAppDiscount: DiscountAutomaticAppInput!) {
        discountAutomaticAppUpdate(id: $id, automaticAppDiscount: $automaticAppDiscount) {
          automaticAppDiscount {
            title
          }
        }
      }
    `, {
      variables: {
        id: nativeDiscountId,
        automaticAppDiscount: {
          title: uniqueTitle
        }
      }
    });
  }

  await admin.graphql(`
    mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        userErrors {
          message
        }
      }
    }
  `, {
    variables: {
      metafields: [
        {
          namespace: "discount_engine",
          key: "all_discount",
          type: "json",
          value: JSON.stringify(updatedDiscounts),
          ownerId: shopResult.data.shop.id
        },
        // 4. ALSO save configuration to the DISCOUNT metafield (for the Function to read)
        {
          namespace: "discount_engine",
          key: "all_discount",
          type: "json",
          value: JSON.stringify(newDiscountEntry),
          ownerId: nativeDiscountId
        }
      ]
    }
  });
  
  return redirect("/app");
};

export default function NewDiscount() {
    const navigate = useNavigate();
    const submit = useSubmit();
    const actionData = useActionData();
    const navigation = useNavigation();
    const [searchParams] = useSearchParams();
    const type = searchParams.get("type");
    const discount = All_Discounts.find((d) => d.path === type);

    const isSaving = navigation.state !== "idle";

    const [formState, setFormState] = useState({
        title: "",
        configuration: {
            buyType: "quantity",
            getDiscountType: "percentage"
        }
    });

    if (!discount) {
        return (
            <Page title="Error" backAction={{ content: "Home", onAction: () => navigate("/app") }}>
                <Layout>
                    <Layout.Section>
                        <Card>
                            <BlockStack gap="200">
                                <Text as="p">Invalid discount type selected.</Text>
                                <Button onClick={() => navigate("/app")}>Return to Dashboard</Button>
                            </BlockStack>
                        </Card>
                    </Layout.Section>
                </Layout>
            </Page>
        );
    }

    const handleSave = () => {
        submit(
            {
                type,
                title: formState.title,
                configuration: JSON.stringify(formState.configuration)
            },
            { method: "POST" }
        );
    };

    const renderForm = () => {
        switch (type) {
            case "bogo":
                return <Bogo formState={formState} setFormState={setFormState} />;
            default:
                return (
                    <Layout.Section>
                        <Card>
                            <BlockStack gap="400">
                                <BlockStack gap="200">
                                    <Text as="h2" variant="headingMd">
                                        {discount.title}
                                    </Text>
                                    <Text as="p" variant="bodySm" tone="subdued">
                                        {discount.description}
                                    </Text>
                                </BlockStack>
                                <Text as="p">The configuration form for this discount type is currently under development.</Text>
                            </BlockStack>
                        </Card>
                    </Layout.Section>
                );
        }
    };

    return (
        <Page
            title={`Create ${discount.title}`}
            backAction={{ content: "Home", onAction: () => navigate("/app") }}
        >
            <Layout>
                {actionData?.error && (
                    <Layout.Section>
                        <Banner title="Error saving discount" tone="critical">
                            <p>{actionData.error}</p>
                        </Banner>
                    </Layout.Section>
                )}
                {renderForm()}
                <Layout.Section variant="oneThird">
                    <Card>
                        <BlockStack gap="200">
                            <Text as="h2" variant="headingMd">
                                Summary
                            </Text>
                            <Text as="p" tone="subdued">
                                {formState.title || "No title set"}
                            </Text>
                        </BlockStack>
                    </Card>
                </Layout.Section>
            </Layout>
            <PageActions
                primaryAction={{
                    content: "Save",
                    onAction: handleSave,
                    loading: isSaving,
                    disabled: isSaving
                }}
                secondaryActions={[
                    {
                        content: "Discard",
                        onAction: () => navigate("/app"),
                        disabled: isSaving
                    },
                ]}
            />
        </Page>
    );
}