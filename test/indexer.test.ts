import { describe, it, expect } from "vitest";
import { createTestIndexer } from "envio";


describe("ChainlinkProxy AnswerUpdated", () => {
  it("stores a ChainlinkProxy_AnswerUpdated entity with gas cost", async () => {
    const indexer = createTestIndexer();

    const chainId = 1;
    const blockNumber = 23100000;
    const feedAddress = "0x7d4E742018fb52E48b08BE73d041C18B21de6Fb5"; // ETH/USD feed from config.yaml
    const params = { current: 300000000000n, roundId: 42n, updatedAt: 1700000000n };
    const gasUsed = 100000n;
    const effectiveGasPrice = 20000000000n;

    await indexer.process({
      chains: {
        [chainId]: {
          simulate: [
            {
              contract: "ChainlinkProxy",
              event: "AnswerUpdated",
              params,
              srcAddress: feedAddress,
              block: { number: blockNumber, timestamp: 1700000000 },
              transaction: { gasUsed, effectiveGasPrice },
              logIndex: 0,
            },
          ],
        },
      },
    });

    const id = `${chainId}_${blockNumber}_0`;
    const actual = await indexer.ChainlinkProxy_AnswerUpdated.getOrThrow(id);

    expect(actual).toMatchObject({
      id,
      current: params.current,
      roundId: params.roundId,
      updatedAt: params.updatedAt,
      nativeTokenUsed: gasUsed * effectiveGasPrice,
      feedAddress,
    });
  });
});

const ETH_FEED_ID =
  "0x4554480000000000000000000000000000000000000000000000000000000000";
const BTC_FEED_ID =
  "0x4254430000000000000000000000000000000000000000000000000000000000";

describe("RedstoneProxy ValueUpdate", () => {
  it("stores ETH feed updates and skips other feeds", async () => {
    const indexer = createTestIndexer();
    const chainId = 1;
    const blockNumber = 23100001;
    const effectiveGasPrice = 10000000000n;

    await indexer.process({
      chains: {
        [chainId]: {
          simulate: [
            {
              contract: "RedstoneProxy",
              event: "ValueUpdate",
              params: { value: 250000000000n, dataFeedId: ETH_FEED_ID, updatedAt: 1700000100n },
              srcAddress: "0xd72a6BA4a87DDB33e801b3f1c7750b2d0911fC6C",
              block: { number: blockNumber, timestamp: 1700000100 },
              transaction: { gasUsed: 400000n, effectiveGasPrice },
              logIndex: 1,
            },
            {
              contract: "RedstoneProxy",
              event: "ValueUpdate",
              params: { value: 6000000000000n, dataFeedId: BTC_FEED_ID, updatedAt: 1700000100n },
              srcAddress: "0xd72a6BA4a87DDB33e801b3f1c7750b2d0911fC6C",
              block: { number: blockNumber, timestamp: 1700000100 },
              transaction: { gasUsed: 400000n, effectiveGasPrice },
              logIndex: 2,
            },
          ],
        },
      },
    });

    const eth = await indexer.RedstoneProxy_ValueUpdate.getOrThrow(`${chainId}_${blockNumber}_1`);
    expect(eth).toMatchObject({
      value: 250000000000n,
      dataFeedId: ETH_FEED_ID,
      updatedAt: 1700000100n,
      nativeTokenUsed: 65_000n * effectiveGasPrice,
    });
    expect(await indexer.RedstoneProxy_ValueUpdate.get(`${chainId}_${blockNumber}_2`)).toBeUndefined();
  });
});

describe("Chronicle_ETH_USD_3", () => {
  it("scales Poked and OpPoked values from 18 to 8 decimals", async () => {
    const indexer = createTestIndexer();
    const chainId = 1;
    const blockNumber = 23100002;
    const caller = "0x0000000000000000000000000000000000000001";
    const tx = { gasUsed: 90000n, effectiveGasPrice: 5000000000n };

    await indexer.process({
      chains: {
        [chainId]: {
          simulate: [
            {
              contract: "Chronicle_ETH_USD_3",
              event: "Poked",
              params: { caller, val: 2500_000000000000000000n, age: 1700000200n },
              block: { number: blockNumber, timestamp: 1700000200 },
              transaction: tx,
              logIndex: 3,
            },
            {
              contract: "Chronicle_ETH_USD_3",
              event: "OpPoked",
              params: {
                caller,
                opFeed: "0x0000000000000000000000000000000000000002",
                schnorrData: ["0x" + "00".repeat(32), "0x0000000000000000000000000000000000000003", "0x"],
                pokeData: [2600_000000000000000000n, 1700000300n],
              },
              block: { number: blockNumber, timestamp: 1700000300 },
              transaction: tx,
              logIndex: 4,
            },
          ],
        },
      },
    });

    expect(await indexer.Chronicle_ETH_USD_3_Poked.getOrThrow(`${chainId}_${blockNumber}_3`)).toMatchObject({
      val: 250000000000n,
      age: 1700000200,
      updatedAt: 1700000200n,
      nativeTokenUsed: tx.gasUsed * tx.effectiveGasPrice,
    });
    expect(await indexer.Chronicle_ETH_USD_3_Poked.getOrThrow(`${chainId}_${blockNumber}_4`)).toMatchObject({
      val: 260000000000n,
      age: 1700000300,
      updatedAt: 1700000300n,
    });
  });
});
