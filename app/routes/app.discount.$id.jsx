import { Page, Layout, Card, Text, BlockStack, Button, PageActions, Banner } from "@shopify/polaris";
import { useNavigate, useSubmit, redirect, useNavigation, useActionData, useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import All_Discounts from "../config/All_Discounts";
import Bogo from "../components/DiscountForms/Bogo";
import { useState } from "react";

export const loader = async ({ request, params }) => {
  const { admin } = await authenticate.admin(request);
  const { id: encodedId } = params;
  const id = decodeURIComponent(encodedId);

  // 1. Fetch from shop metafield to get configuration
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
  const discounts = JSON.parse(shopResult.data.shop.metafield?.value || "[]");
  const discount = discounts.find(d => d.id === id);

  if (!discount) {
    throw new Response("Not Found", { status: 404 });
  }

  return { discount, shopId: shopResult.data.shop.id };
};

export const action = async ({ request, params }) => {
  const { admin } = await authenticate.admin(request);
  const { id: encodedId } = params;
  const id = decodeURIComponent(encodedId);

  const formData = await request.formData();
  const title = formData.get("title");
  const type = formData.get("type");
  const configuration = JSON.parse(formData.get("configuration") || "{}");
  const shopId = formData.get("shopId");

  // 1. Update the native Shopify Discount object
  const discountResponse = await admin.graphql(`
    mutation discountAutomaticAppUpdate($id: ID!, $automaticAppDiscount: DiscountAutomaticAppInput!) {
      discountAutomaticAppUpdate(id: $id, automaticAppDiscount: $automaticAppDiscount) {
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
      id: id,
      automaticAppDiscount: {
        title: title
      }
    }
  });

  const discountResult = await discountResponse.json();
  const userErrors = discountResult.data?.discountAutomaticAppUpdate?.userErrors || [];

  if (userErrors.length > 0) {
    console.error("Discount Update Errors:", userErrors);
    return { error: userErrors[0]?.message || "Failed to update native discount" };
  }

  // 2. Update the shop-level list in metafield
  const shopResponse = await admin.graphql(`
    query {
      shop {
        metafield(namespace: "discount_engine", key: "all_discount") {
          value
        }
      }
    }
  `);
  const shopResult = await shopResponse.json();
  const existingDiscounts = JSON.parse(shopResult.data.shop.metafield?.value || "[]");
  
  const updatedDiscounts = existingDiscounts.map(d => {
    if (d.id === id) {
      return {
        ...d,
        title,
        ...configuration
      };
    }
    return d;
  });

  const updatedEntry = updatedDiscounts.find(d => d.id === id);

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
          ownerId: shopId
        },
        // 3. ALSO update configuration in the DISCOUNT metafield (for the Function to read)
        {
          namespace: "discount_engine",
          key: "all_discount",
          type: "json",
          value: JSON.stringify(updatedEntry),
          ownerId: id
        }
      ]
    }
  });
  
  return redirect("/app");
};

export default function EditDiscount() {
    const { discount, shopId } = useLoaderData();
    const navigate = useNavigate();
    const submit = useSubmit();
    const actionData = useActionData();
    const navigation = useNavigation();
    
    const discountMetadata = All_Discounts.find((d) => d.path === discount.type);

    const isSaving = navigation.state !== "idle";

    const [formState, setFormState] = useState({
        title: discount.title,
        configuration: {
            buyType: discount.buyType || "quantity",
            buyQuantity: discount.buyQuantity || "",
            buyAmount: discount.buyAmount || "",
            buyProducts: discount.buyProducts || [],
            getQuantity: discount.getQuantity || "",
            getDiscountType: discount.getDiscountType || "percentage",
            getValue: discount.getValue || "",
            getProducts: discount.getProducts || [],
            maxUses: discount.maxUses || "",
            status: discount.status || "Active"
        }
    });

    const handleSave = () => {
        submit(
            {
                type: discount.type,
                title: formState.title,
                configuration: JSON.stringify(formState.configuration),
                shopId
            },
            { method: "POST" }
        );
    };

    const renderForm = () => {
        if (!discountMetadata) {
            return <Text>Invalid discount type</Text>;
        }

        switch (discount.type) {
            case "bogo":
                return <Bogo formState={formState} setFormState={setFormState} />;
            default:
                return (
                    <Layout.Section>
                        <Card>
                            <BlockStack gap="400">
                                <BlockStack gap="200">
                                    <Text as="h2" variant="headingMd">
                                        {discountMetadata.title}
                                    </Text>
                                    <Text as="p" variant="bodySm" tone="subdued">
                                        {discountMetadata.description}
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
            title={`Edit ${discount.title}`}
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
                    content: "Save Changes",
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
