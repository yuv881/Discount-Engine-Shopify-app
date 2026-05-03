import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { Page, Layout, Card, Text, BlockStack, InlineStack, IndexTable, Badge, Box, useIndexResourceState, Button } from "@shopify/polaris";
import Modal from "../components/Modal";
import Pagination from "../components/Pagination";
import { Icon, Spinner } from "@shopify/polaris";
import { DeleteIcon, EditIcon } from "@shopify/polaris-icons";
import { useLoaderData, useSubmit, useNavigation, useNavigate } from "react-router";
import { useState } from "react";

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);

  const response = await admin.graphql(`
    query {
      shop {
        id
        metafield(namespace: "discount_engine", key: "all_discount") {
          value
        }
      }
    }
  `);

  const result = await response.json();
  const discounts = JSON.parse(result.data.shop.metafield?.value || "[]");

  return { discounts, shopId: result.data.shop.id };
};

export const action = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const actionType = formData.get("actionType");
  const discountId = formData.get("discountId");
  const shopId = formData.get("shopId");

  if (actionType === "delete" || actionType === "bulkDelete") {
    const idsToDelete = actionType === "bulkDelete"
      ? JSON.parse(formData.get("discountIds"))
      : [discountId];

    // 1. Delete the native Shopify discounts (if they are real GIDs)
    for (const id of idsToDelete) {
      if (id.startsWith("gid://shopify/DiscountAutomaticNode/")) {
        await admin.graphql(`
          mutation discountAutomaticDelete($id: ID!) {
            discountAutomaticDelete(id: $id) {
              deletedAutomaticDiscountId
              userErrors {
                message
              }
            }
          }
        `, {
          variables: { id }
        });
      }
    }

    // 2. Update the shop-level list
    const response = await admin.graphql(`
      query {
        shop {
          metafield(namespace: "discount_engine", key: "all_discount") {
            value
          }
        }
      }
    `);
    const result = await response.json();
    const existingDiscounts = JSON.parse(result.data.shop.metafield?.value || "[]");
    const updatedDiscounts = existingDiscounts.filter(d => !idsToDelete.includes(d.id));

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
        metafields: [{
          namespace: "discount_engine",
          key: "all_discount",
          type: "json",
          value: JSON.stringify(updatedDiscounts),
          ownerId: shopId
        }]
      }
    });
  }

  return { success: true };
};

export default function Index() {
  const { discounts, shopId } = useLoaderData();
  const submit = useSubmit();
  const navigation = useNavigation();
  const navigate = useNavigate();

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedDiscounts = discounts.slice(startIndex, startIndex + itemsPerPage);

  const hasNext = startIndex + itemsPerPage < discounts.length;
  const hasPrevious = currentPage > 1;

  const isDeleting = navigation.state !== "idle" &&
    (navigation.formData?.get("actionType") === "delete" || navigation.formData?.get("actionType") === "bulkDelete");

  const { selectedResources, allResourcesSelected, handleSelectionChange } = useIndexResourceState(discounts);

  const bulkActions = [
    {
      content: isDeleting ? <Spinner size="small" /> : 'Delete discounts',
      destructive: true,
      disabled: isDeleting,
      onAction: () => {
        if (confirm("Are you sure you want to delete the selected discounts?")) {
          submit(
            { actionType: "bulkDelete", discountIds: JSON.stringify(selectedResources), shopId },
            { method: "POST" }
          );
        }
      },
    },
  ];

  return (
    <Page primaryAction={<Modal />}>
      <Layout>
        <Layout.Section>
          <InlineStack gap="400">
            <div style={{ flex: 1 }}>
              <Card>
                <BlockStack gap="100">
                  <Text variant="headingSm" as="h3" tone="subdued">Total Discounts</Text>
                  <Text variant="headingLg" as="p">{discounts.length}</Text>
                </BlockStack>
              </Card>
            </div>
            <div style={{ flex: 1 }}>
              <Card>
                <BlockStack gap="100">
                  <Text variant="headingSm" as="h3" tone="subdued">Active Discounts</Text>
                  <Text variant="headingLg" as="p">
                    {discounts.filter(d => d.status === "Active").length}
                  </Text>
                </BlockStack>
              </Card>
            </div>
            <div style={{ flex: 1 }}>
              <Card>
                <BlockStack gap="100">
                  <Text variant="headingSm" as="h3" tone="subdued">Inactive Discounts</Text>
                  <Text variant="headingLg" as="p">
                    {discounts.filter(d => d.status === "Inactive").length}
                  </Text>
                </BlockStack>
              </Card>
            </div>
          </InlineStack>
        </Layout.Section>

        <Layout.Section>
          <Card padding="0">
            <Box padding="400">
              <Text as="h2" variant="headingMd">
                All Discounts
              </Text>
            </Box>
            <IndexTable
              resourceName={{
                singular: "discount",
                plural: "discounts",
              }}
              itemCount={discounts.length}
              headings={[
                { title: "Title" },
                { title: "Type" },
                { title: "Status" },
                { title: "Customer Buys" },
                { title: "Customer Gets" },
                { title: "Discount Type" },
                { title: "Action" },
              ]}
              selectedResources={selectedResources}
              onSelectionChange={handleSelectionChange}
              allResourcesSelected={allResourcesSelected}
              someResourcesSelected={selectedResources.length > 0 && !allResourcesSelected}
              selectedItemsCount={allResourcesSelected ? 'All' : selectedResources.length}
              promotedBulkActions={bulkActions}
            >
              {paginatedDiscounts.map((discount, index) => (
                <IndexTable.Row
                  id={discount.id}
                  key={discount.id}
                  selected={selectedResources.includes(discount.id)}
                  position={startIndex + index}
                  onClick={() => navigate(`/app/discount/${encodeURIComponent(discount.id)}`)}
                >
                  <IndexTable.Cell>
                    <Text variant="bodyMd" fontWeight="bold" as="span">
                      {discount.title}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>{discount.type}</IndexTable.Cell>
                  <IndexTable.Cell>
                    <Badge tone={discount.status === "Active" ? "success" : "critical"}>
                      {discount.status}
                    </Badge>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    {discount.buyQuantity ? `${discount.buyQuantity} Products` : discount.buyAmount ? `$${discount.buyAmount}` : "Any"}
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    {discount.getDiscountType === "free" ? (
                      `Free (${discount.getQuantity || 1} Products)`
                    ) : (
                      discount.getValue ? `${discount.getValue}% Off` : "N/A"
                    )}
                  </IndexTable.Cell>
                  <IndexTable.Cell>{discount.discountType || "Automatic"}</IndexTable.Cell>
                  <IndexTable.Cell>
                    <InlineStack gap="100">
                      <Button
                        icon={EditIcon}
                        onClick={() => navigate(`/app/discount/${encodeURIComponent(discount.id)}`)}
                        loading={navigation.state === "loading" && navigation.location?.pathname.includes(encodeURIComponent(discount.id))}
                        accessibilityLabel={`Edit ${discount.title}`}
                      />
                      <Button
                        icon={DeleteIcon}
                        tone="critical"
                        onClick={() => {
                          if (confirm("Are you sure you want to delete this discount?")) {
                            submit(
                              { actionType: "delete", discountId: discount.id, shopId },
                              { method: "POST" }
                            );
                          }
                        }}
                        loading={navigation.state !== "idle" && navigation.formData?.get("discountId") === discount.id}
                        accessibilityLabel={`Delete ${discount.title}`}
                      />
                    </InlineStack>
                  </IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
            {discounts.length > itemsPerPage && (
              <Pagination
                hasNext={hasNext}
                hasPrevious={hasPrevious}
                onNext={() => setCurrentPage(prev => prev + 1)}
                onPrevious={() => setCurrentPage(prev => prev - 1)}
              />
            )}
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
